import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { MatchStatus, RoundResult } from '@prisma/client';
import { RoundsService } from './rounds.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadgeEngineService } from '../badges/badge-engine.service';
import { MissionEngineService } from '../missions/mission-engine.service';
import { GatewayService } from '../gateway/gateway.service';
import { NotificationsService } from '../notifications/notifications.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { matchFixture, roundFixture, IDS } from '../test/fixtures';

/** Mock del GatewayService: tutti i metodi sono no-op */
const gatewayMock = {
  emitRoundAdded: jest.fn().mockResolvedValue(undefined),
  emitMatchCompleted: jest.fn().mockResolvedValue(undefined),
  emitStandingsUpdated: jest.fn().mockResolvedValue(undefined),
  emitTournamentCompleted: jest.fn().mockResolvedValue(undefined),
  emitPhaseAdvanced: jest.fn().mockResolvedValue(undefined),
  emitBracketUpdated: jest.fn().mockResolvedValue(undefined),
  setServer: jest.fn(),
};

const badgeEngineMock = { checkAfterMatch: jest.fn().mockResolvedValue(undefined) };
const missionEngineMock = { updateAfterMatch: jest.fn().mockResolvedValue(undefined) };
const notificationsMock = {
  sendRoundAdded: jest.fn().mockResolvedValue(undefined),
  sendMatchCompleted: jest.fn().mockResolvedValue(undefined),
  sendBadgeUnlocked: jest.fn().mockResolvedValue(undefined),
};

describe('RoundsService', () => {
  let service: RoundsService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RoundsService,
        { provide: PrismaService, useValue: prisma },
        { provide: BadgeEngineService, useValue: badgeEngineMock },
        { provide: MissionEngineService, useValue: missionEngineMock },
        { provide: GatewayService, useValue: gatewayMock },
        { provide: NotificationsService, useValue: notificationsMock },
      ],
    }).compile();

    service = module.get<RoundsService>(RoundsService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── findByMatch ──────────────────────────────────────────────────────────

  describe('findByMatch', () => {
    it('restituisce i round ordinati per numero', async () => {
      prisma.match.findUnique.mockResolvedValue(matchFixture);
      prisma.round.findMany.mockResolvedValue([roundFixture]);

      const result = await service.findByMatch(IDS.MATCH_1);
      expect(result).toHaveLength(1);
    });

    it('lancia NotFoundException se il match non esiste', async () => {
      prisma.match.findUnique.mockResolvedValue(null);
      await expect(service.findByMatch('ghost')).rejects.toThrow();
    });
  });

  // ─── submitRound ─────────────────────────────────────────────────────────

  describe('submitRound', () => {
    const dto = {
      combo1Id: IDS.COMBO_1,
      combo2Id: IDS.COMBO_2,
      result: RoundResult.SPIN,
      winnerId: IDS.USER_1,
    };

    /**
     * Helper: configura il prisma mock per un round normale
     * dove nessuno ha ancora raggiunto la soglia di 4 punti.
     */
    function setupMatchInProgress(score1 = 0, score2 = 0) {
      const m = {
        ...matchFixture,
        player1Score: score1,
        player2Score: score2,
        rounds: [],
      };

      // loadMatchWithContext
      prisma.match.findUnique.mockResolvedValueOnce(m);

      // Transazione: crea round + aggiorna match
      prisma.$transaction.mockImplementationOnce(async (cb) => {
        const txMock = {
          round: { create: jest.fn().mockResolvedValue({ ...roundFixture, id: 'new-round-id' }) },
          match: { update: jest.fn().mockResolvedValue({ ...m, player1Score: score1 + 1 }) },
          user: { findUnique: jest.fn(), update: jest.fn() },
          combo: { update: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
          blade: { update: jest.fn() },
          tournamentStanding: { update: jest.fn() },
        };
        await cb(txMock);
      });

      // findUnique post-transazione (stato aggiornato)
      prisma.match.findUnique.mockResolvedValueOnce({
        ...m,
        player1Score: score1 + 1,
        status: MatchStatus.IN_PROGRESS,
        rounds: [{ result: RoundResult.SPIN, winnerId: IDS.USER_1 }],
      });

      // findMatchDetailed
      prisma.match.findUnique.mockResolvedValueOnce({
        ...m,
        player1Score: score1 + 1,
        rounds: [roundFixture],
        player1: { id: IDS.USER_1, username: 'player1' },
        player2: { id: IDS.USER_2, username: 'player2' },
        winner: null,
      });
    }

    it('inserisce un round SPIN e assegna 1 punto al vincitore', async () => {
      setupMatchInProgress(0, 0);

      const result = await service.submitRound(IDS.MATCH_1, dto);

      expect(result).toBeDefined();
      // La transazione deve essere stata chiamata
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('lancia BadRequestException se il match è già completato', async () => {
      prisma.match.findUnique.mockResolvedValueOnce({
        ...matchFixture,
        status: MatchStatus.COMPLETED,
        rounds: [],
      });

      await expect(service.submitRound(IDS.MATCH_1, dto)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('lancia BadRequestException se il winnerId non è un giocatore del match', async () => {
      prisma.match.findUnique.mockResolvedValueOnce({
        ...matchFixture,
        rounds: [],
      });

      await expect(
        service.submitRound(IDS.MATCH_1, {
          ...dto,
          winnerId: 'stranger-id',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lancia BadRequestException se combo1Id non è registrata da player1', async () => {
      prisma.match.findUnique.mockResolvedValueOnce({
        ...matchFixture,
        rounds: [],
        tournament: {
          registrations: [
            // player1 ha registrato COMBO_2, non COMBO_1
            { userId: IDS.USER_1, selectedCombos: [{ comboId: IDS.COMBO_2 }] },
            { userId: IDS.USER_2, selectedCombos: [{ comboId: IDS.COMBO_2 }] },
          ],
        },
      });

      await expect(service.submitRound(IDS.MATCH_1, dto)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ─── Calcolo punteggio round ──────────────────────────────────────────────

  describe('calcolo punti per tipo risultato', () => {
    /**
     * Verifica che la transazione riceva il valore `points` corretto
     * per ogni tipo di risultato round.
     */
    async function getRoundPoints(result: RoundResult): Promise<number> {
      let capturedPoints = 0;

      const m = { ...matchFixture, player1Score: 0, player2Score: 0, rounds: [] };
      prisma.match.findUnique.mockResolvedValueOnce(m);

      prisma.$transaction.mockImplementationOnce(async (cb) => {
        const txMock = {
          round: {
            create: jest.fn().mockImplementation(({ data }) => {
              capturedPoints = data.points;
              return Promise.resolve({ ...roundFixture, id: 'r', points: data.points });
            }),
          },
          match: { update: jest.fn().mockResolvedValue(m) },
          user: { findUnique: jest.fn(), update: jest.fn() },
          combo: { update: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
          blade: { update: jest.fn() },
          tournamentStanding: { update: jest.fn() },
        };
        await cb(txMock);
      });

      prisma.match.findUnique.mockResolvedValue({
        ...m,
        status: MatchStatus.IN_PROGRESS,
        rounds: [],
      });

      await service.submitRound(IDS.MATCH_1, {
        combo1Id: IDS.COMBO_1,
        combo2Id: IDS.COMBO_2,
        result,
        winnerId: IDS.USER_1,
      });

      return capturedPoints;
    }

    it('SPIN vale 1 punto', async () => {
      expect(await getRoundPoints(RoundResult.SPIN)).toBe(1);
    });

    it('OVER vale 2 punti', async () => {
      expect(await getRoundPoints(RoundResult.OVER)).toBe(2);
    });

    it('BURST vale 2 punti', async () => {
      expect(await getRoundPoints(RoundResult.BURST)).toBe(2);
    });

    it('EXTREME vale 3 punti', async () => {
      expect(await getRoundPoints(RoundResult.EXTREME)).toBe(3);
    });
  });
});
