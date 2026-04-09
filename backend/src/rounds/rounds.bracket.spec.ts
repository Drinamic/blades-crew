/**
 * Test simulazione realistica — Bracket e Fase Knockout
 *
 * Copre:
 * 1. generateSingleEliminationBracket (3, 4, 5, 6 giocatori)
 * 2. checkKnockoutPhaseAdvancement (avanzamento turni + chiusura torneo)
 * 3. generateKnockoutFromGroups (8 giocatori, 2 gironi)
 * 4. Logica match: round → punteggio → chiusura a 4 punti → classifica
 */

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

// ─── Mock dipendenze esterne ─────────────────────────────────────────────────

const gatewayMock = {
  emitRoundAdded: jest.fn().mockResolvedValue(undefined),
  emitMatchCompleted: jest.fn().mockResolvedValue(undefined),
  emitStandingsUpdated: jest.fn().mockResolvedValue(undefined),
  emitTournamentCompleted: jest.fn().mockResolvedValue(undefined),
  emitPhaseAdvanced: jest.fn().mockResolvedValue(undefined),
  emitBracketUpdated: jest.fn().mockResolvedValue(undefined),
  setServer: jest.fn(),
};

const badgeEngineMock = {
  checkAfterMatch: jest.fn().mockResolvedValue(undefined),
  checkAfterTournament: jest.fn().mockResolvedValue(undefined),
};

const missionEngineMock = {
  updateAfterMatch: jest.fn().mockResolvedValue(undefined),
  updateAfterTournament: jest.fn().mockResolvedValue(undefined),
};

const notificationsMock = {
  notifyRoundAdded: jest.fn().mockResolvedValue(undefined),
  notifyMatchCompleted: jest.fn().mockResolvedValue(undefined),
};

// ─── UUID deterministici ─────────────────────────────────────────────────────

const T = 'tour-0000-0000-0000-000000000001';
const P = (n: number) => `user-0000-0000-0000-${String(n).padStart(12, '0')}`;

// 8 giocatori fake (P1…P8)
const PLAYERS = Array.from({ length: 8 }, (_, i) => P(i + 1));

// ─── Helpers mock ────────────────────────────────────────────────────────────

/** Costruisce un match mock */
function mockMatch(opts: {
  id: string;
  phase: string;
  status?: MatchStatus;
  isBye?: boolean;
  winnerId?: string | null;
  player1Id?: string;
  player2Id?: string;
  groupId?: string | null;
  roundNumber?: number | null;
}) {
  return {
    id: opts.id,
    tournamentId: T,
    phase: opts.phase,
    status: opts.status ?? MatchStatus.PENDING,
    isBye: opts.isBye ?? false,
    winnerId: opts.winnerId ?? null,
    player1Id: opts.player1Id ?? PLAYERS[0],
    player2Id: opts.player2Id ?? PLAYERS[1],
    groupId: opts.groupId ?? null,
    roundNumber: opts.roundNumber ?? null,
    player1Score: 0,
    player2Score: 0,
    rounds: [],
    tournament: {
      registrations: PLAYERS.map((uid) => ({
        userId: uid,
        selectedCombos: [{ comboId: `combo-${uid}` }],
      })),
    },
  };
}

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('RoundsService — Bracket & Knockout', () => {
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

  // ─── generateSingleEliminationBracket ─────────────────────────────────────

  describe('generateSingleEliminationBracket', () => {
    beforeEach(() => {
      prisma.match.createMany.mockResolvedValue({ count: 0 });
    });

    it('4 giocatori → 2 match SEMIFINAL, 0 BYE', async () => {
      await (service as any).generateSingleEliminationBracket(T, PLAYERS.slice(0, 4));

      const [call] = prisma.match.createMany.mock.calls;
      const matches = call[0].data as any[];
      expect(matches).toHaveLength(2);
      expect(matches.every((m) => m.phase === 'SEMIFINAL')).toBe(true);
      expect(matches.every((m) => !m.isBye)).toBe(true);
    });

    it('3 giocatori → 1 match reale + 1 BYE, entrambi SEMIFINAL', async () => {
      await (service as any).generateSingleEliminationBracket(T, PLAYERS.slice(0, 3));

      const [call] = prisma.match.createMany.mock.calls;
      const matches = call[0].data as any[];
      expect(matches).toHaveLength(2);

      const byes = matches.filter((m) => m.isBye);
      const real = matches.filter((m) => !m.isBye);
      expect(byes).toHaveLength(1);
      expect(real).toHaveLength(1);

      // Il BYE deve essere auto-completato con il vincitore impostato
      expect(byes[0].status).toBe(MatchStatus.COMPLETED);
      expect(byes[0].winnerId).toBeDefined();

      expect(matches.every((m) => m.phase === 'SEMIFINAL')).toBe(true);
    });

    it('5 giocatori → bracketSize=8, fase QUARTERFINAL, 2 real + 1 BYE', async () => {
      await (service as any).generateSingleEliminationBracket(T, PLAYERS.slice(0, 5));

      const [call] = prisma.match.createMany.mock.calls;
      const matches = call[0].data as any[];
      // bracketSize=8 → 4 slot → 3 match (2 real + 1 BYE) + 1 slot vuoto skippato
      expect(matches).toHaveLength(3);
      expect(matches.every((m) => m.phase === 'QUARTERFINAL')).toBe(true);
      expect(matches.filter((m) => m.isBye)).toHaveLength(1);
      expect(matches.filter((m) => !m.isBye)).toHaveLength(2);
    });

    it('6 giocatori → bracketSize=8, 3 real match QUARTERFINAL, 0 BYE', async () => {
      await (service as any).generateSingleEliminationBracket(T, PLAYERS.slice(0, 6));

      const [call] = prisma.match.createMany.mock.calls;
      const matches = call[0].data as any[];
      expect(matches).toHaveLength(3);
      expect(matches.every((m) => !m.isBye)).toBe(true);
    });

    it('2 giocatori → 1 match FINAL', async () => {
      await (service as any).generateSingleEliminationBracket(T, PLAYERS.slice(0, 2));

      const [call] = prisma.match.createMany.mock.calls;
      const matches = call[0].data as any[];
      expect(matches).toHaveLength(1);
      expect(matches[0].phase).toBe('FINAL');
      expect(matches[0].isBye).toBeFalsy();
    });
  });

  // ─── checkKnockoutPhaseAdvancement ────────────────────────────────────────

  describe('checkKnockoutPhaseAdvancement', () => {
    it('nessun match knockout → return senza azioni', async () => {
      prisma.match.findMany.mockResolvedValue([]);

      await (service as any).checkKnockoutPhaseAdvancement(T);

      expect(prisma.match.createMany).not.toHaveBeenCalled();
    });

    it('match aperti esistenti → non avanza', async () => {
      prisma.match.findMany.mockResolvedValue([
        mockMatch({ id: 'm1', phase: 'SEMIFINAL', status: MatchStatus.IN_PROGRESS }),
        mockMatch({ id: 'm2', phase: 'SEMIFINAL', status: MatchStatus.PENDING }),
      ]);

      await (service as any).checkKnockoutPhaseAdvancement(T);

      expect(prisma.match.createMany).not.toHaveBeenCalled();
    });

    it('4 giocatori: 2 SF completate → genera 1 FINAL', async () => {
      prisma.match.findMany.mockResolvedValue([
        mockMatch({ id: 'm1', phase: 'SEMIFINAL', status: MatchStatus.COMPLETED, winnerId: PLAYERS[0] }),
        mockMatch({ id: 'm2', phase: 'SEMIFINAL', status: MatchStatus.COMPLETED, winnerId: PLAYERS[2] }),
      ]);
      prisma.match.createMany.mockResolvedValue({ count: 1 });

      await (service as any).checkKnockoutPhaseAdvancement(T);

      expect(prisma.match.createMany).toHaveBeenCalledTimes(1);
      const generatedMatches = prisma.match.createMany.mock.calls[0][0].data as any[];
      expect(generatedMatches).toHaveLength(1);
      expect(generatedMatches[0].phase).toBe('FINAL');
    });

    it('5 giocatori: 2 QF reali + 1 BYE completati → genera 2 match SF (1 real + 1 BYE)', async () => {
      const byeWinner = PLAYERS[4];
      prisma.match.findMany.mockResolvedValue([
        mockMatch({ id: 'm1', phase: 'QUARTERFINAL', status: MatchStatus.COMPLETED, winnerId: PLAYERS[0] }),
        mockMatch({ id: 'm2', phase: 'QUARTERFINAL', status: MatchStatus.COMPLETED, winnerId: PLAYERS[2] }),
        mockMatch({ id: 'bye', phase: 'QUARTERFINAL', status: MatchStatus.COMPLETED, winnerId: byeWinner, isBye: true }),
      ]);
      prisma.match.createMany.mockResolvedValue({ count: 2 });

      await (service as any).checkKnockoutPhaseAdvancement(T);

      expect(prisma.match.createMany).toHaveBeenCalledTimes(1);
      const generatedMatches = prisma.match.createMany.mock.calls[0][0].data as any[];
      // 3 vincitori → bracketSize=4 → 2 match (1 real + 1 BYE)
      expect(generatedMatches).toHaveLength(2);
      expect(generatedMatches.every((m) => m.phase === 'SEMIFINAL')).toBe(true);
      expect(generatedMatches.filter((m) => m.isBye)).toHaveLength(1);
    });

    it('FINAL completata → checkTournamentCompletion chiude il torneo', async () => {
      prisma.match.findMany.mockResolvedValue([
        mockMatch({
          id: 'final',
          phase: 'FINAL',
          status: MatchStatus.COMPLETED,
          winnerId: PLAYERS[0],
          player1Id: PLAYERS[0],
          player2Id: PLAYERS[1],
        }),
      ]);

      // Mock per checkTournamentCompletion
      prisma.match.count.mockResolvedValue(0); // 0 match aperti → torneo completo
      prisma.tournamentStanding.findFirst.mockResolvedValue({
        userId: PLAYERS[0],
        tournamentId: T,
        groupId: 'MAIN',
        points: 9,
        wins: 3,
        losses: 0,
        pointDiff: 10,
      });
      prisma.$transaction.mockImplementationOnce(async (cb: Function) => {
        const tx = {
          tournament: { update: jest.fn().mockResolvedValue({}) },
          user: { update: jest.fn().mockResolvedValue({}) },
        };
        return cb(tx);
      });
      prisma.tournamentRegistration.findMany.mockResolvedValue(
        PLAYERS.slice(0, 2).map((uid) => ({ userId: uid })),
      );

      await (service as any).checkKnockoutPhaseAdvancement(T);

      // Il torneo deve essere stato aggiornato a COMPLETED
      // (verifichiamo via $transaction che è stato chiamato)
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('FINAL completata → emitBracketUpdated NON viene chiamato (solo per round intermedi)', async () => {
      prisma.match.findMany.mockResolvedValue([
        mockMatch({ id: 'final', phase: 'FINAL', status: MatchStatus.COMPLETED, winnerId: PLAYERS[0] }),
      ]);
      prisma.match.count.mockResolvedValue(0);
      prisma.tournamentStanding.findFirst.mockResolvedValue({ userId: PLAYERS[0], tournamentId: T, groupId: 'MAIN', points: 9, wins: 3, losses: 0, pointDiff: 10 });
      prisma.$transaction.mockResolvedValue(undefined);
      prisma.tournamentRegistration.findMany.mockResolvedValue([]);

      await (service as any).checkKnockoutPhaseAdvancement(T);

      // emitBracketUpdated viene chiamato solo quando si genera un nuovo round, non quando si chiude il torneo
      expect(gatewayMock.emitBracketUpdated).not.toHaveBeenCalled();
    });

    it('dopo SF generate, emitBracketUpdated viene emesso', async () => {
      prisma.match.findMany.mockResolvedValue([
        mockMatch({ id: 'm1', phase: 'SEMIFINAL', status: MatchStatus.COMPLETED, winnerId: PLAYERS[0] }),
        mockMatch({ id: 'm2', phase: 'SEMIFINAL', status: MatchStatus.COMPLETED, winnerId: PLAYERS[1] }),
      ]);
      prisma.match.createMany.mockResolvedValue({ count: 1 });

      await (service as any).checkKnockoutPhaseAdvancement(T);

      expect(gatewayMock.emitBracketUpdated).toHaveBeenCalledWith(T);
    });
  });

  // ─── generateKnockoutFromGroups ───────────────────────────────────────────

  describe('generateKnockoutFromGroups — 8 giocatori, 2 gironi, top 2 per girone', () => {
    it('seleziona 4 qualificati (2 da ogni girone) e genera bracket SEMIFINAL', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        config: { qualifiedPerGroup: 2 },
      });

      // 2 gironi: A e B
      prisma.match.groupBy.mockResolvedValue([
        { groupId: 'A' },
        { groupId: 'B' },
      ]);

      // Top 2 del girone A
      prisma.tournamentStanding.findMany
        .mockResolvedValueOnce([
          { userId: PLAYERS[0] },
          { userId: PLAYERS[1] },
        ])
        // Top 2 del girone B
        .mockResolvedValueOnce([
          { userId: PLAYERS[4] },
          { userId: PLAYERS[5] },
        ]);

      prisma.tournamentStanding.createMany.mockResolvedValue({ count: 4 });
      prisma.match.createMany.mockResolvedValue({ count: 2 });

      await (service as any).generateKnockoutFromGroups(T);

      // Deve aver chiamato createMany per gli standing MAIN
      expect(prisma.tournamentStanding.createMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.arrayContaining([
            expect.objectContaining({ groupId: 'MAIN', tournamentId: T }),
          ]),
        }),
      );

      // Deve aver generato il bracket (4 qualificati → 2 SF match)
      expect(prisma.match.createMany).toHaveBeenCalled();
      const generatedMatches = prisma.match.createMany.mock.calls[0][0].data as any[];
      expect(generatedMatches).toHaveLength(2);
      expect(generatedMatches.every((m) => m.phase === 'SEMIFINAL')).toBe(true);
    });

    it('con qualifiedPerGroup default (2), 4 gironi → 8 qualificati → QF bracket', async () => {
      prisma.tournament.findUnique.mockResolvedValue({ config: {} });

      prisma.match.groupBy.mockResolvedValue([
        { groupId: 'A' }, { groupId: 'B' }, { groupId: 'C' }, { groupId: 'D' },
      ]);

      // 2 qualificati per girone × 4 gironi = 8 qualificati
      for (let i = 0; i < 4; i++) {
        prisma.tournamentStanding.findMany.mockResolvedValueOnce([
          { userId: PLAYERS[i * 2] },
          { userId: PLAYERS[i * 2 + 1] },
        ]);
      }

      prisma.tournamentStanding.createMany.mockResolvedValue({ count: 8 });
      prisma.match.createMany.mockResolvedValue({ count: 4 });

      await (service as any).generateKnockoutFromGroups(T);

      const generatedMatches = prisma.match.createMany.mock.calls[0][0].data as any[];
      // 8 giocatori → bracketSize=8 → 4 match QUARTERFINAL
      expect(generatedMatches).toHaveLength(4);
      expect(generatedMatches.every((m) => m.phase === 'QUARTERFINAL')).toBe(true);
    });
  });

  // ─── Logica match: round per round ───────────────────────────────────────

  describe('submitRound — logica punteggio e chiusura match', () => {
    const P1 = PLAYERS[0];
    const P2 = PLAYERS[1];
    const COMBO1 = `combo-${P1}`;
    const COMBO2 = `combo-${P2}`;

    /** Crea un match in corso con punteggi impostati */
    function buildMatchInProgress(p1Score: number, p2Score: number) {
      return {
        id: 'match-x',
        tournamentId: T,
        player1Id: P1,
        player2Id: P2,
        player1Score: p1Score,
        player2Score: p2Score,
        status: MatchStatus.IN_PROGRESS,
        winnerId: null,
        groupId: null,
        roundNumber: null,
        isBye: false,
        rounds: Array.from({ length: p1Score + p2Score }, (_, i) => ({ id: `r${i}` })),
        tournament: {
          registrations: [
            { userId: P1, selectedCombos: [{ comboId: COMBO1 }] },
            { userId: P2, selectedCombos: [{ comboId: COMBO2 }] },
          ],
        },
      };
    }

    const dto = {
      combo1Id: COMBO1,
      combo2Id: COMBO2,
      result: RoundResult.SPIN, // 1 punto
      winnerId: P1,
    };

    it('SPIN vale 1 punto: 3+1=4 → chiude il match', async () => {
      const match = buildMatchInProgress(3, 0);

      prisma.match.findUnique.mockResolvedValueOnce(match);

      let capturedMatchUpdate: any = null;
      prisma.$transaction.mockImplementationOnce(async (cb: Function) => {
        const tx = {
          round: {
            create: jest.fn().mockResolvedValue({ id: 'new-r' }),
            findMany: jest.fn().mockResolvedValue([]),
          },
          match: {
            update: jest.fn().mockImplementation((args) => {
              capturedMatchUpdate = args.data;
              return { ...match, ...args.data };
            }),
          },
          user: {
            findUnique: jest.fn().mockResolvedValue({ currentWinStreak: 0, maxWinStreak: 0 }),
            update: jest.fn(),
          },
          combo: { update: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
          blade: { update: jest.fn() },
          tournamentStanding: { update: jest.fn() },
          tournament: { findUnique: jest.fn(), update: jest.fn() },
        };
        return cb(tx);
      });

      prisma.match.findUnique.mockResolvedValueOnce({
        ...match,
        player1Score: 3,
        status: MatchStatus.IN_PROGRESS,
        rounds: [{ result: RoundResult.SPIN, winnerId: P1 }],
      });
      prisma.match.findUnique.mockResolvedValueOnce({ ...match });

      await service.submitRound('match-x', dto);

      // SPIN (1pt) + punteggio attuale 3 = 4 → il match DEVE essere chiuso
      // Aspettarsi che il match diventi COMPLETED con P1 vincitore
      expect(capturedMatchUpdate.status).toBe(MatchStatus.COMPLETED);
      expect(capturedMatchUpdate.winnerId).toBe(P1);
    });

    it('BURST vale 2 punti', async () => {
      const match = buildMatchInProgress(0, 0);
      prisma.match.findUnique.mockResolvedValueOnce(match);

      let capturedRoundCreate: any = null;
      prisma.$transaction.mockImplementationOnce(async (cb: Function) => {
        const tx = {
          round: {
            create: jest.fn().mockImplementation((args) => {
              capturedRoundCreate = args.data;
              return { id: 'r-burst', ...args.data };
            }),
          },
          match: { update: jest.fn().mockResolvedValue(match) },
          user: { findUnique: jest.fn(), update: jest.fn() },
          combo: { update: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
          blade: { update: jest.fn() },
          tournamentStanding: { update: jest.fn() },
          tournament: { findUnique: jest.fn(), update: jest.fn() },
        };
        return cb(tx);
      });

      prisma.match.findUnique.mockResolvedValue({ ...match, rounds: [] });

      await service.submitRound('match-x', {
        combo1Id: COMBO1,
        combo2Id: COMBO2,
        result: RoundResult.BURST,
        winnerId: P1,
      });

      expect(capturedRoundCreate.points).toBe(2);
    });

    it('EXTREME vale 3 punti', async () => {
      const match = buildMatchInProgress(0, 0);
      prisma.match.findUnique.mockResolvedValueOnce(match);

      let capturedRoundCreate: any = null;
      prisma.$transaction.mockImplementationOnce(async (cb: Function) => {
        const tx = {
          round: {
            create: jest.fn().mockImplementation((args) => {
              capturedRoundCreate = args.data;
              return { id: 'r-ext', ...args.data };
            }),
          },
          match: { update: jest.fn().mockResolvedValue(match) },
          user: { findUnique: jest.fn(), update: jest.fn() },
          combo: { update: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
          blade: { update: jest.fn() },
          tournamentStanding: { update: jest.fn() },
          tournament: { findUnique: jest.fn(), update: jest.fn() },
        };
        return cb(tx);
      });

      prisma.match.findUnique.mockResolvedValue({ ...match, rounds: [] });

      await service.submitRound('match-x', {
        combo1Id: COMBO1,
        combo2Id: COMBO2,
        result: RoundResult.EXTREME,
        winnerId: P2,
      });

      expect(capturedRoundCreate.points).toBe(3);
    });

    it('match già COMPLETED → lancia BadRequestException', async () => {
      const completedMatch = buildMatchInProgress(4, 1);
      completedMatch.status = MatchStatus.COMPLETED;

      prisma.match.findUnique.mockResolvedValueOnce(completedMatch);

      await expect(service.submitRound('match-x', dto)).rejects.toThrow(BadRequestException);
    });

    it('match PENDING → lancia BadRequestException (serve /open prima)', async () => {
      const pendingMatch = buildMatchInProgress(0, 0);
      pendingMatch.status = MatchStatus.PENDING;

      prisma.match.findUnique.mockResolvedValueOnce(pendingMatch);

      await expect(service.submitRound('match-x', dto)).rejects.toThrow(BadRequestException);
    });

    it('combo non registrata → lancia BadRequestException', async () => {
      const match = buildMatchInProgress(0, 0);
      prisma.match.findUnique.mockResolvedValueOnce(match);

      await expect(
        service.submitRound('match-x', {
          combo1Id: 'combo-sconosciuta',
          combo2Id: COMBO2,
          result: RoundResult.SPIN,
          winnerId: P1,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('vincitore non valido (ID esterno) → lancia BadRequestException', async () => {
      const match = buildMatchInProgress(0, 0);
      prisma.match.findUnique.mockResolvedValueOnce(match);

      await expect(
        service.submitRound('match-x', {
          combo1Id: COMBO1,
          combo2Id: COMBO2,
          result: RoundResult.SPIN,
          winnerId: 'user-estraneo',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('classifica NON viene aggiornata finché il match non è chiuso', async () => {
      // Simula: P1 ha 2 punti, P2 ha 0 — aggiunge SPIN (1 pt P1) → 3 punti, match ancora aperto
      const match = buildMatchInProgress(2, 0);
      prisma.match.findUnique.mockResolvedValueOnce(match);

      let standingUpdateCalled = false;
      prisma.$transaction.mockImplementationOnce(async (cb: Function) => {
        const tx = {
          round: { create: jest.fn().mockResolvedValue({ id: 'r-new' }) },
          match: {
            update: jest.fn().mockResolvedValue({
              ...match,
              player1Score: 3,
              status: MatchStatus.IN_PROGRESS,
              winnerId: null,
            }),
          },
          user: { findUnique: jest.fn(), update: jest.fn() },
          combo: { update: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
          blade: { update: jest.fn() },
          tournamentStanding: {
            update: jest.fn().mockImplementation(() => {
              standingUpdateCalled = true;
            }),
          },
          tournament: { findUnique: jest.fn(), update: jest.fn() },
        };
        return cb(tx);
      });

      prisma.match.findUnique.mockResolvedValueOnce({
        ...match,
        player1Score: 3,
        status: MatchStatus.IN_PROGRESS,
        winnerId: null,
        rounds: [{ result: RoundResult.SPIN, winnerId: P1 }],
      });
      prisma.match.findUnique.mockResolvedValueOnce({ ...match });

      await service.submitRound('match-x', dto);

      // Standing non deve essere stato aggiornato perché il match non è ancora chiuso
      expect(standingUpdateCalled).toBe(false);
    });

    it('a 4 punti esatti (1+1+2 BURST), il match si chiude e la classifica viene aggiornata', async () => {
      // P1 ha già 3 punti (risultato di round precedenti), aggiunge SPIN (1pt) → 4 → chiude
      const match = buildMatchInProgress(3, 0);
      prisma.match.findUnique.mockResolvedValueOnce(match);

      let standingUpdateCalled = false;
      prisma.$transaction.mockImplementationOnce(async (cb: Function) => {
        const tx = {
          round: {
            create: jest.fn().mockResolvedValue({ id: 'r-win' }),
            findMany: jest.fn().mockResolvedValue([]),
          },
          match: {
            update: jest.fn().mockResolvedValue({
              ...match,
              player1Score: 4,
              status: MatchStatus.COMPLETED,
              winnerId: P1,
            }),
          },
          user: {
            findUnique: jest.fn().mockResolvedValue({ currentWinStreak: 1, maxWinStreak: 1 }),
            update: jest.fn(),
          },
          combo: { update: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
          blade: { update: jest.fn() },
          tournamentStanding: {
            update: jest.fn().mockImplementation(() => {
              standingUpdateCalled = true;
              return {};
            }),
          },
          tournament: { findUnique: jest.fn(), update: jest.fn() },
        };
        return cb(tx);
      });

      // Post-transazione
      prisma.match.findUnique.mockResolvedValueOnce({
        ...match,
        player1Score: 4,
        status: MatchStatus.COMPLETED,
        winnerId: P1,
        rounds: [{ result: RoundResult.SPIN, winnerId: P1 }],
      });
      prisma.match.findUnique.mockResolvedValueOnce({ ...match, rounds: [] });

      // Per checkPhaseAdvancement
      prisma.tournament.findUnique.mockResolvedValue({ type: 'ROUND_ROBIN', status: 'ACTIVE', config: {} });
      prisma.match.count.mockResolvedValue(0);
      prisma.tournamentStanding.findFirst.mockResolvedValue({ userId: P1, tournamentId: T, groupId: 'MAIN', points: 3, wins: 1, losses: 0, pointDiff: 4 });
      prisma.$transaction.mockResolvedValue(undefined);
      prisma.tournamentRegistration.findMany.mockResolvedValue([{ userId: P1 }, { userId: P2 }]);

      await service.submitRound('match-x', dto);

      expect(standingUpdateCalled).toBe(true);
    });
  });
});
