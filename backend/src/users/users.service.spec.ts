import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { userFixture, adminFixture, IDS } from '../test/fixtures';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── findById ─────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('restituisce utente con statistiche se trovato', async () => {
      prisma.user.findUnique.mockResolvedValue(userFixture);

      const result = await service.findById(IDS.USER_1);

      expect(result).toEqual(userFixture);
      expect(prisma.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: IDS.USER_1 } }),
      );
    });

    it('lancia NotFoundException se utente non esiste', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.findById('non-esiste')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ─── getPublicProfile ─────────────────────────────────────────────────────

  describe('getPublicProfile', () => {
    it('restituisce profilo senza email', async () => {
      const publicProfile = {
        id: userFixture.id,
        username: userFixture.username,
        avatarUrl: null,
        totalWins: 5,
        totalLosses: 2,
        tournamentsWon: 1,
        badges: [],
      };
      prisma.user.findUnique.mockResolvedValue(publicProfile);

      const result = await service.getPublicProfile(IDS.USER_1);

      expect(result).not.toHaveProperty('email');
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('lancia NotFoundException se utente non esiste', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.getPublicProfile('x')).rejects.toThrow(NotFoundException);
    });
  });

  // ─── updateSelf ───────────────────────────────────────────────────────────

  describe('updateSelf', () => {
    it('aggiorna avatarUrl e restituisce profilo parziale', async () => {
      const updated = {
        id: IDS.USER_1,
        username: 'player1',
        email: 'player1@test.com',
        avatarUrl: 'http://minio/avatars/new.jpg',
        fcmToken: null,
      };
      prisma.user.update.mockResolvedValue(updated);

      const result = await service.updateSelf(IDS.USER_1, {
        avatarUrl: 'http://minio/avatars/new.jpg',
      });

      expect(result.avatarUrl).toBe('http://minio/avatars/new.jpg');
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: IDS.USER_1 } }),
      );
    });
  });

  // ─── changeRole ───────────────────────────────────────────────────────────

  describe('changeRole', () => {
    it('SUPER_ADMIN può promuovere un USER ad ADMIN', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(adminFixture)   // requester
        .mockResolvedValueOnce(userFixture);   // target

      prisma.user.update.mockResolvedValue({
        id: IDS.USER_1,
        username: 'player1',
        role: Role.ADMIN,
      });

      const result = await service.changeRole(IDS.ADMIN, IDS.USER_1, Role.ADMIN);

      expect(result.role).toBe(Role.ADMIN);
    });

    it('lancia ForbiddenException se il richiedente non è SUPER_ADMIN', async () => {
      // richiedente è USER normale
      prisma.user.findUnique.mockResolvedValueOnce({
        ...userFixture,
        role: Role.USER,
      });

      await expect(
        service.changeRole(IDS.USER_1, IDS.USER_2, Role.ADMIN),
      ).rejects.toThrow(ForbiddenException);
    });

    it('lancia ForbiddenException se il target è SUPER_ADMIN', async () => {
      const targetSuperAdmin = { ...adminFixture, id: IDS.USER_2, role: Role.SUPER_ADMIN };

      prisma.user.findUnique
        .mockResolvedValueOnce(adminFixture)    // requester
        .mockResolvedValueOnce(targetSuperAdmin); // target

      await expect(
        service.changeRole(IDS.ADMIN, IDS.USER_2, Role.USER),
      ).rejects.toThrow(ForbiddenException);
    });

    it('lancia NotFoundException se il target non esiste', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(adminFixture) // requester
        .mockResolvedValueOnce(null);        // target non trovato

      await expect(
        service.changeRole(IDS.ADMIN, 'ghost', Role.USER),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── findAll ──────────────────────────────────────────────────────────────

  describe('findAll', () => {
    it('restituisce lista utenti', async () => {
      prisma.user.findMany.mockResolvedValue([userFixture]);
      const result = await service.findAll();
      expect(result).toHaveLength(1);
    });
  });
});
