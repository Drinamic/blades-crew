import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { TournamentStatus } from '@prisma/client';
import { StatsService } from './stats.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { userFixture, IDS } from '../test/fixtures';

describe('StatsService', () => {
  let service: StatsService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StatsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<StatsService>(StatsService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── getUserStats ─────────────────────────────────────────────────────────

  describe('getUserStats', () => {
    it('calcola correttamente winrate e totalMatches', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...userFixture,
        totalWins: 7,
        totalLosses: 3,
        registrations: [{ tournamentId: 't-1' }, { tournamentId: 't-2' }],
        badges: [],
      });
      // groupBy per distribuzione round
      prisma.round.groupBy.mockResolvedValue([]);

      const result = await service.getUserStats(IDS.USER_1);

      expect(result.totalMatches).toBe(10);
      expect(result.winrate).toBeCloseTo(0.7, 2);
      expect(result.tournamentsPlayed).toBe(2);
    });

    it('restituisce winrate 0 se non ha disputato match', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...userFixture,
        totalWins: 0,
        totalLosses: 0,
        registrations: [],
        badges: [],
      });
      prisma.round.groupBy.mockResolvedValue([]);

      const result = await service.getUserStats(IDS.USER_1);

      expect(result.winrate).toBe(0);
      expect(result.totalMatches).toBe(0);
    });

    it('lancia NotFoundException se utente non trovato', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.getUserStats('ghost')).rejects.toThrow(NotFoundException);
    });
  });

  // ─── getLeaderboard ───────────────────────────────────────────────────────

  describe('getLeaderboard', () => {
    it('restituisce utenti ordinati per totalWins desc', async () => {
      prisma.user.findMany.mockResolvedValue([
        { ...userFixture, totalWins: 10 },
        { ...userFixture, id: IDS.USER_2, totalWins: 3 },
      ]);

      const result = await service.getLeaderboard(10);

      expect(result).toHaveLength(2);
      expect(result[0].totalWins).toBeGreaterThan(result[1].totalWins);
    });
  });

  // ─── getUserBladeStats ────────────────────────────────────────────────────

  describe('getUserBladeStats', () => {
    it('calcola winrate per ogni blade', async () => {
      prisma.blade.findMany.mockResolvedValue([
        {
          id: IDS.BLADE_1,
          name: 'Dran Sword',
          type: 'ATTACK',
          totalWins: 8,
          totalLosses: 2,
          totalUsage: 10,
        },
      ]);

      const result = await service.getUserBladeStats(IDS.USER_1);

      expect(result[0].winrate).toBeCloseTo(0.8, 2);
      expect(result[0].totalMatches).toBe(10);
    });
  });

  // ─── getBladeTypeStats ────────────────────────────────────────────────────

  describe('getBladeTypeStats', () => {
    it('aggrega le statistiche per tipo di blade', async () => {
      prisma.blade.findMany.mockResolvedValue([
        { bladeCatalog: { type: 'ATTACK' }, totalWins: 5, totalLosses: 2, totalUsage: 7 },
        { bladeCatalog: { type: 'ATTACK' }, totalWins: 3, totalLosses: 1, totalUsage: 4 },
        { bladeCatalog: { type: 'STAMINA' }, totalWins: 2, totalLosses: 4, totalUsage: 6 },
      ]);

      const result = await service.getBladeTypeStats(IDS.USER_1);

      const attack = result.find((r) => r.type === 'ATTACK')!;
      const stamina = result.find((r) => r.type === 'STAMINA')!;

      expect(attack.wins).toBe(8);
      expect(attack.losses).toBe(3);
      expect(attack.winrate).toBeCloseTo(8 / 11, 2);
      expect(stamina.wins).toBe(2);
    });

    it('restituisce winrate 0 per blade mai usate', async () => {
      prisma.blade.findMany.mockResolvedValue([
        { bladeCatalog: { type: 'DEFENSE' }, totalWins: 0, totalLosses: 0, totalUsage: 0 },
      ]);

      const result = await service.getBladeTypeStats(IDS.USER_1);

      expect(result[0].winrate).toBe(0);
    });
  });

  // ─── getUserTournamentHistory ─────────────────────────────────────────────

  describe('getUserTournamentHistory', () => {
    it('restituisce storico tornei con classifica finale', async () => {
      prisma.tournamentRegistration.findMany.mockResolvedValue([
        {
          tournamentId: IDS.TOURNAMENT_1,
          userId: IDS.USER_1,
          createdAt: new Date(),
          tournament: {
            id: IDS.TOURNAMENT_1,
            name: 'Test Tournament',
            type: 'ROUND_ROBIN',
            status: TournamentStatus.COMPLETED,
            createdAt: new Date(),
          },
        },
      ]);
      prisma.tournamentStanding.findMany.mockResolvedValue([
        { tournamentId: IDS.TOURNAMENT_1, points: 6, wins: 2, losses: 1 },
      ]);

      const result = await service.getUserTournamentHistory(IDS.USER_1);

      expect(result).toHaveLength(1);
      expect(result[0].standing).not.toBeNull();
      expect(result[0].standing!.points).toBe(6);
    });

    it('restituisce standing null per tornei non ancora completati', async () => {
      prisma.tournamentRegistration.findMany.mockResolvedValue([
        {
          tournamentId: IDS.TOURNAMENT_1,
          userId: IDS.USER_1,
          createdAt: new Date(),
          tournament: {
            id: IDS.TOURNAMENT_1,
            name: 'Active Tournament',
            type: 'ROUND_ROBIN',
            status: TournamentStatus.IN_PROGRESS,
            createdAt: new Date(),
          },
        },
      ]);
      prisma.tournamentStanding.findMany.mockResolvedValue([]);

      const result = await service.getUserTournamentHistory(IDS.USER_1);

      expect(result[0].standing).toBeNull();
    });
  });

  // ─── getUserComboStats ────────────────────────────────────────────────────

  describe('getUserComboStats', () => {
    it('segna isSignificant = true solo per combo con ≥3 match', async () => {
      prisma.combo.findMany.mockResolvedValue([
        {
          id: IDS.COMBO_1,
          totalWins: 2,
          totalLosses: 1,
          totalUsage: 3,
          blade: { bladeCatalog: { name: 'Dran Sword', type: 'ATTACK' } },
          racket: { racketCatalog: { name: 'Wizard Rod', type: 'BALANCE' } },
          bit: { bitCatalog: { name: 'Flat', type: 'STAMINA' } },
        },
        {
          id: IDS.COMBO_2,
          totalWins: 1,
          totalLosses: 0,
          totalUsage: 1,
          blade: { bladeCatalog: { name: 'Dran Buster', type: 'ATTACK' } },
          racket: { racketCatalog: { name: 'Dran Rod', type: 'BALANCE' } },
          bit: { bitCatalog: { name: 'Ball', type: 'STAMINA' } },
        },
      ]);

      const result = await service.getUserComboStats(IDS.USER_1);

      const combo1 = result.find((c) => c.id === IDS.COMBO_1)!;
      const combo2 = result.find((c) => c.id === IDS.COMBO_2)!;

      expect(combo1.isSignificant).toBe(true);  // 3 partite = soglia
      expect(combo2.isSignificant).toBe(false); // 1 partita < soglia
    });
  });
});
