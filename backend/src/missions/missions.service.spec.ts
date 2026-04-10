import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { MissionsService } from './missions.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { missionFixture, IDS } from '../test/fixtures';
import { MissionType } from '@prisma/client';

describe('MissionsService', () => {
  let service: MissionsService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MissionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<MissionsService>(MissionsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('crea una missione', async () => {
      prisma.mission.create.mockResolvedValue(missionFixture);

      const result = await service.create({
        name: 'Vincitore giornaliero',
        description: 'Vinci 3 match oggi',
        type: MissionType.DAILY,
        condition: { type: 'matchesWon', target: 3 },
        rewardAvatarId: undefined,
        isActive: true,
      });

      expect(prisma.mission.create).toHaveBeenCalled();
      expect(result).toEqual(missionFixture);
    });
  });

  describe('findAll', () => {
    it('restituisce tutte le missioni attive', async () => {
      prisma.mission.findMany.mockResolvedValue([missionFixture]);

      const result = await service.findAll();

      expect(prisma.mission.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { isActive: true } }),
      );
      expect(result).toHaveLength(1);
    });
  });

  describe('findById', () => {
    it('restituisce la missione se trovata', async () => {
      prisma.mission.findUnique.mockResolvedValue(missionFixture);

      const result = await service.findById(IDS.MISSION_1);

      expect(result).toEqual(missionFixture);
    });

    it('lancia NotFoundException se non trovata', async () => {
      prisma.mission.findUnique.mockResolvedValue(null);

      await expect(service.findById('ghost')).rejects.toThrow(NotFoundException);
    });
  });

  describe('setActive', () => {
    it('aggiorna lo stato isActive', async () => {
      prisma.mission.findUnique.mockResolvedValue(missionFixture);
      prisma.mission.update.mockResolvedValue({ ...missionFixture, isActive: false });

      const result = await service.setActive(IDS.MISSION_1, false);

      expect(prisma.mission.update).toHaveBeenCalledWith({
        where: { id: IDS.MISSION_1 },
        data: { isActive: false },
      });
      expect(result.isActive).toBe(false);
    });

    it('lancia NotFoundException se la missione non esiste', async () => {
      prisma.mission.findUnique.mockResolvedValue(null);

      await expect(service.setActive('ghost', true)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findUserMissions', () => {
    it('combina missioni globali con il progresso utente', async () => {
      prisma.mission.findMany.mockResolvedValue([missionFixture]);
      prisma.userMission.findMany.mockResolvedValue([
        {
          missionId: IDS.MISSION_1,
          progress: 2,
          completed: false,
          completedAt: null,
          expiresAt: new Date(Date.now() + 86400000),
        },
      ]);

      const result = await service.findUserMissions(IDS.USER_1);

      expect(result).toHaveLength(1);
      expect(result[0].currentValue).toBe(2);
      expect(result[0].status).toBe('active');
    });

    it('restituisce currentValue=0 per missioni non ancora iniziate', async () => {
      prisma.mission.findMany.mockResolvedValue([missionFixture]);
      prisma.userMission.findMany.mockResolvedValue([]);

      const result = await service.findUserMissions(IDS.USER_1);

      expect(result[0].currentValue).toBe(0);
      expect(result[0].status).toBe('active');
    });
  });

  describe('assignMissionsToUser', () => {
    it('assegna le missioni attive a un utente', async () => {
      prisma.mission.findMany.mockResolvedValue([
        { id: IDS.MISSION_1, type: MissionType.DAILY },
      ]);
      prisma.userMission.createMany.mockResolvedValue({ count: 1 });

      await service.assignMissionsToUser(IDS.USER_1);

      expect(prisma.userMission.createMany).toHaveBeenCalledWith(
        expect.objectContaining({ skipDuplicates: true }),
      );
    });

    it('filtra per tipo se specificato', async () => {
      prisma.mission.findMany.mockResolvedValue([]);
      prisma.userMission.createMany.mockResolvedValue({ count: 0 });

      await service.assignMissionsToUser(IDS.USER_1, MissionType.WEEKLY);

      expect(prisma.mission.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ type: MissionType.WEEKLY }),
        }),
      );
    });
  });

  describe('renewExpiredMissions', () => {
    it('elimina le missioni scadute e riassegna', async () => {
      prisma.userMission.deleteMany.mockResolvedValue({ count: 2 });
      prisma.mission.findMany.mockResolvedValue([]);
      prisma.userMission.createMany.mockResolvedValue({ count: 0 });

      await service.renewExpiredMissions(IDS.USER_1);

      expect(prisma.userMission.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ userId: IDS.USER_1 }) }),
      );
      expect(prisma.mission.findMany).toHaveBeenCalled();
    });
  });
});
