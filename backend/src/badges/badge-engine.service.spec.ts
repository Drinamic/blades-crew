import { Test, TestingModule } from '@nestjs/testing';
import { BadgeEngineService } from './badge-engine.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { badgeFixture, userFixture, IDS } from '../test/fixtures';
import { RoundResult } from '@prisma/client';

const notificationsMock = {
  sendBadgeUnlocked: jest.fn().mockResolvedValue(undefined),
  sendRoundAdded: jest.fn().mockResolvedValue(undefined),
  sendMatchCompleted: jest.fn().mockResolvedValue(undefined),
};

describe('BadgeEngineService', () => {
  let service: BadgeEngineService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BadgeEngineService,
        { provide: PrismaService, useValue: prisma },
        { provide: NotificationsService, useValue: notificationsMock },
      ],
    }).compile();
    service = module.get<BadgeEngineService>(BadgeEngineService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── checkAfterMatch ──────────────────────────────────────────────────────

  describe('checkAfterMatch', () => {
    const ctx = {
      winnerId: IDS.USER_1,
      loserId: IDS.USER_2,
      tournamentId: IDS.TOURNAMENT_1,
      rounds: [
        { result: RoundResult.EXTREME, winnerId: IDS.USER_1 },
        { result: RoundResult.SPIN, winnerId: IDS.USER_1 },
      ],
    };

    it('verifica badge per vincitore e perdente senza crash se non ci sono badge', async () => {
      // Nessun badge attivo → nessun check necessario
      prisma.userBadge.findMany.mockResolvedValue([]);
      prisma.badge.findMany.mockResolvedValue([]);

      await service.checkAfterMatch(ctx);

      // findMany chiamato almeno una volta (per la lista badge globale o per gli sbloccati)
      expect(prisma.userBadge.findMany).toHaveBeenCalled();
    });

    it('sblocca un badge "firstWin" al primo vincitore che soddisfa la condizione', async () => {
      const firstWinBadge = { ...badgeFixture, condition: { type: 'firstWin' } };

      // Per vincitore: badge non ancora sbloccato, 1 vittoria
      prisma.userBadge.findMany
        .mockResolvedValueOnce([])  // winner: nessun badge sbloccato
        .mockResolvedValueOnce([]); // loser: nessun badge sbloccato

      prisma.badge.findMany
        .mockResolvedValueOnce([firstWinBadge])  // pending badge winner
        .mockResolvedValueOnce([]);              // pending badge loser

      prisma.user.findUnique
        .mockResolvedValueOnce({ ...userFixture, id: IDS.USER_1, totalWins: 1 }) // winner stats
        .mockResolvedValueOnce({ ...userFixture, id: IDS.USER_2, totalWins: 0 }); // loser stats

      prisma.userBadge.createMany.mockResolvedValue({ count: 1 });

      await service.checkAfterMatch(ctx);

      expect(prisma.userBadge.createMany).toHaveBeenCalled();
    });

    it('non assegna badge già sbloccato (idempotente)', async () => {
      // Badge già sbloccato → findMany per winner restituisce il badge già presente
      // → badge.findMany (pending) restituisce [] perché è già filtrato
      prisma.userBadge.findMany
        .mockResolvedValueOnce([{ badgeId: IDS.BADGE_1 }])  // winner: già sbloccato
        .mockResolvedValueOnce([]);                          // loser

      prisma.badge.findMany
        .mockResolvedValueOnce([])  // winner: nessun badge pending (tutti già sbloccati)
        .mockResolvedValueOnce([]); // loser

      prisma.userBadge.createMany.mockResolvedValue({ count: 0 });

      await service.checkAfterMatch(ctx);

      // createMany non chiamato perché non ci sono badge da assegnare
      expect(prisma.userBadge.createMany).not.toHaveBeenCalled();
    });
  });

  // ─── checkAfterTournament ────────────────────────────────────────────────

  describe('checkAfterTournament', () => {
    it('esegue il check per tutti i partecipanti', async () => {
      prisma.tournamentRegistration.findMany = jest.fn().mockResolvedValue([
        { userId: IDS.USER_1 },
        { userId: IDS.USER_2 },
      ]);

      // Per ogni partecipante: badge sbloccati + badge pending
      prisma.userBadge.findMany.mockResolvedValue([]);
      prisma.badge.findMany.mockResolvedValue([]);

      await service.checkAfterTournament(IDS.TOURNAMENT_1, IDS.USER_1);

      expect(prisma.userBadge.findMany).toHaveBeenCalled();
    });
  });
});
