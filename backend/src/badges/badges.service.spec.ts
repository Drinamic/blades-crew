import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { BadgesService } from './badges.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { badgeFixture, IDS } from '../test/fixtures';

describe('BadgesService', () => {
  let service: BadgesService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BadgesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<BadgesService>(BadgesService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('crea un badge se il nome non esiste già', async () => {
      prisma.badge.findFirst.mockResolvedValue(null);
      prisma.badge.create.mockResolvedValue(badgeFixture);

      const dto = {
        name: 'First Blood',
        description: 'Vinci il tuo primo match',
        imageUrl: null,
        condition: { type: 'firstWin' },
      };
      const result = await service.create(dto as any);

      expect(prisma.badge.create).toHaveBeenCalled();
      expect(result).toEqual(badgeFixture);
    });

    it('lancia ConflictException se il nome esiste già', async () => {
      prisma.badge.findFirst.mockResolvedValue(badgeFixture);

      await expect(
        service.create({ name: 'First Blood', description: '', imageUrl: null, condition: {} } as any),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('restituisce tutti i badge', async () => {
      prisma.badge.findMany.mockResolvedValue([badgeFixture]);

      const result = await service.findAll();

      expect(prisma.badge.findMany).toHaveBeenCalled();
      expect(result).toHaveLength(1);
    });
  });

  describe('findById', () => {
    it('restituisce il badge se trovato', async () => {
      prisma.badge.findUnique.mockResolvedValue(badgeFixture);

      const result = await service.findById(IDS.BADGE_1);

      expect(result).toEqual(badgeFixture);
    });

    it('lancia NotFoundException se non trovato', async () => {
      prisma.badge.findUnique.mockResolvedValue(null);

      await expect(service.findById('ghost')).rejects.toThrow(NotFoundException);
    });
  });

  describe('findUserBadges', () => {
    it('restituisce i badge sbloccati da un utente', async () => {
      const userBadge = {
        userId: IDS.USER_1,
        badgeId: IDS.BADGE_1,
        unlockedAt: new Date(),
        badge: badgeFixture,
      };
      prisma.userBadge.findMany.mockResolvedValue([userBadge]);

      const result = await service.findUserBadges(IDS.USER_1);

      expect(prisma.userBadge.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: IDS.USER_1 } }),
      );
      expect(result).toHaveLength(1);
    });
  });

  describe('findAllWithUserStatus', () => {
    it('arricchisce i badge con flag unlocked', async () => {
      const unlockedAt = new Date();
      prisma.badge.findMany.mockResolvedValue([badgeFixture]);
      prisma.userBadge.findMany.mockResolvedValue([
        { badgeId: IDS.BADGE_1, unlockedAt },
      ]);

      const result = await service.findAllWithUserStatus(IDS.USER_1);

      expect(result[0].unlocked).toBe(true);
      expect(result[0].unlockedAt).toEqual(unlockedAt);
    });

    it('marca come non sbloccato se non presente', async () => {
      prisma.badge.findMany.mockResolvedValue([badgeFixture]);
      prisma.userBadge.findMany.mockResolvedValue([]);

      const result = await service.findAllWithUserStatus(IDS.USER_1);

      expect(result[0].unlocked).toBe(false);
      expect(result[0].unlockedAt).toBeNull();
    });
  });
});
