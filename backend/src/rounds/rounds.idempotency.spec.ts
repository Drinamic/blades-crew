/**
 * Test mirati — Idempotenza, BYE, Race condition, Swiss completeness
 *
 * Copre:
 * 1. checkKnockoutPhaseAdvancement: doppia chiamata non duplica il bracket
 * 2. Doppia chiamata parallela simulata (race condition)
 * 3. BYE: avanzamento automatico e inclusione nel turno successivo
 * 4. Swiss: match aperti bloccano la generazione del top-cut
 * 5. areAllSwissMatchesCompleted: helper correttezza
 */

import { Test, TestingModule } from '@nestjs/testing';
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

// ─── Helpers ─────────────────────────────────────────────────────────────────

const T = 'tour-idem-0000-0000-000000000001';
const P = (n: number) => `user-0000-0000-0000-${String(n).padStart(12, '0')}`;
const PLAYERS = Array.from({ length: 8 }, (_, i) => P(i + 1));

function makeMatch(id: string, phase: string, opts: Partial<{
  status: MatchStatus;
  winnerId: string | null;
  isBye: boolean;
  roundNumber: number | null;
}> = {}) {
  return {
    id,
    tournamentId: T,
    phase,
    status: opts.status ?? MatchStatus.COMPLETED,
    isBye: opts.isBye ?? false,
    winnerId: opts.winnerId ?? PLAYERS[0],
    player1Id: PLAYERS[0],
    player2Id: PLAYERS[1],
    groupId: null,
    roundNumber: opts.roundNumber ?? null,
  };
}

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('RoundsService — Idempotenza & Robustezza', () => {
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

  // ── 1. Idempotenza ──────────────────────────────────────────────────────────

  describe('checkKnockoutPhaseAdvancement — idempotenza', () => {
    it('doppia chiamata sequenziale: createMany invocato UNA sola volta', async () => {
      // Setup: 2 SF completate, nessun match FINAL ancora esistente
      const sfMatches = [
        makeMatch('sf1', 'SEMIFINAL', { winnerId: PLAYERS[0] }),
        makeMatch('sf2', 'SEMIFINAL', { winnerId: PLAYERS[2] }),
      ];

      prisma.match.findMany.mockResolvedValue(sfMatches);
      prisma.match.createMany.mockResolvedValue({ count: 1 });

      // Prima chiamata: FINAL non esiste → genera
      prisma.match.count.mockResolvedValueOnce(0); // idempotency check: FINAL non esiste

      // Seconda chiamata: FINAL già esiste → skip
      prisma.match.count.mockResolvedValueOnce(1); // idempotency check: FINAL esiste già

      await (service as any).checkKnockoutPhaseAdvancement(T);
      await (service as any).checkKnockoutPhaseAdvancement(T);

      expect(prisma.match.createMany).toHaveBeenCalledTimes(1);
    });

    it('fase già avanzata: createMany NON chiamato se nextPhase esiste', async () => {
      const qfMatches = [
        makeMatch('qf1', 'QUARTERFINAL', { winnerId: PLAYERS[0] }),
        makeMatch('qf2', 'QUARTERFINAL', { winnerId: PLAYERS[2] }),
      ];

      prisma.match.findMany.mockResolvedValue(qfMatches);

      // Idempotency check: SEMIFINAL già esiste (es. doppia chiamata precedente)
      prisma.match.count.mockResolvedValue(2);

      await (service as any).checkKnockoutPhaseAdvancement(T);

      expect(prisma.match.createMany).not.toHaveBeenCalled();
    });

    it('race condition simulata: due chiamate "parallele" → createMany una sola volta', async () => {
      const sfMatches = [
        makeMatch('sf1', 'SEMIFINAL', { winnerId: PLAYERS[0] }),
        makeMatch('sf2', 'SEMIFINAL', { winnerId: PLAYERS[1] }),
      ];

      // Entrambe le chiamate vedono le stesse SF completate
      prisma.match.findMany.mockResolvedValue(sfMatches);
      prisma.match.createMany.mockResolvedValue({ count: 1 });

      // Prima chiamata: FINAL non esiste ancora → crea
      // Seconda chiamata: FINAL già esiste (creata dalla prima) → skip
      prisma.match.count
        .mockResolvedValueOnce(0) // call1: FINAL non esiste
        .mockResolvedValueOnce(1); // call2: FINAL esiste già

      // Simula due chiamate quasi contemporanee
      await Promise.all([
        (service as any).checkKnockoutPhaseAdvancement(T),
        (service as any).checkKnockoutPhaseAdvancement(T),
      ]);

      expect(prisma.match.createMany).toHaveBeenCalledTimes(1);
    });

    it('nessun match → return senza azioni', async () => {
      prisma.match.findMany.mockResolvedValue([]);

      await (service as any).checkKnockoutPhaseAdvancement(T);

      expect(prisma.match.count).not.toHaveBeenCalled();
      expect(prisma.match.createMany).not.toHaveBeenCalled();
    });

    it('match aperti presenti → non avanza e non chiama count per nextPhase', async () => {
      prisma.match.findMany.mockResolvedValue([
        makeMatch('sf1', 'SEMIFINAL', { status: MatchStatus.IN_PROGRESS }),
        makeMatch('sf2', 'SEMIFINAL', { status: MatchStatus.PENDING }),
      ]);

      await (service as any).checkKnockoutPhaseAdvancement(T);

      // Non deve neanche arrivare al check idempotenza
      expect(prisma.match.count).not.toHaveBeenCalled();
      expect(prisma.match.createMany).not.toHaveBeenCalled();
    });
  });

  // ── 2. BYE — avanzamento automatico ────────────────────────────────────────

  describe('BYE — inclusione corretta nel bracket successivo', () => {
    it('3 giocatori: 2 QF completate (1 reale + 1 BYE) → genera 1 SF con 2 vincitori', async () => {
      const byeWinner = PLAYERS[2];
      const realWinner = PLAYERS[0];

      // QF phase: 1 match reale + 1 BYE, entrambi completati
      prisma.match.findMany.mockResolvedValue([
        makeMatch('qf-real', 'QUARTERFINAL', { isBye: false, winnerId: realWinner }),
        makeMatch('qf-bye',  'QUARTERFINAL', { isBye: true,  winnerId: byeWinner }),
      ]);

      // Idempotency check: SF non esiste ancora
      prisma.match.count.mockResolvedValueOnce(0);
      prisma.match.createMany.mockResolvedValue({ count: 2 });

      await (service as any).checkKnockoutPhaseAdvancement(T);

      // Deve aver chiamato generateSingleEliminationBracket con 2 vincitori
      expect(prisma.match.createMany).toHaveBeenCalledTimes(1);

      const generatedMatches = prisma.match.createMany.mock.calls[0][0].data as any[];
      // 2 vincitori → bracketSize=2 → 1 FINAL match
      expect(generatedMatches).toHaveLength(1);
      expect(generatedMatches[0].phase).toBe('FINAL');

      // I due vincitori devono essere nel FINAL
      const matchPlayers = [generatedMatches[0].player1Id, generatedMatches[0].player2Id];
      expect(matchPlayers).toContain(realWinner);
      expect(matchPlayers).toContain(byeWinner);
    });

    it('4 giocatori BYE incluso: 5 giocatori → QF con 3 vincitori → SF con BYE', async () => {
      // 5 giocatori → bracketSize=8 → 3 QF (2 real + 1 BYE)
      prisma.match.findMany.mockResolvedValue([
        makeMatch('qf1', 'QUARTERFINAL', { isBye: false, winnerId: PLAYERS[0] }),
        makeMatch('qf2', 'QUARTERFINAL', { isBye: false, winnerId: PLAYERS[2] }),
        makeMatch('qf3', 'QUARTERFINAL', { isBye: true,  winnerId: PLAYERS[4] }),
      ]);

      prisma.match.count.mockResolvedValueOnce(0); // SF non esiste
      prisma.match.createMany.mockResolvedValue({ count: 2 });

      await (service as any).checkKnockoutPhaseAdvancement(T);

      const generatedMatches = prisma.match.createMany.mock.calls[0][0].data as any[];
      // 3 vincitori → bracketSize=4 → 2 SF (1 real + 1 BYE)
      expect(generatedMatches).toHaveLength(2);
      expect(generatedMatches.every((m) => m.phase === 'SEMIFINAL')).toBe(true);
      expect(generatedMatches.filter((m) => m.isBye)).toHaveLength(1);
    });

    it('generateSingleEliminationBracket: BYE creato COMPLETED con winnerId assegnato', async () => {
      prisma.match.createMany.mockResolvedValue({ count: 2 });

      // 3 giocatori → bracketSize=4 → 2 slot → 1 real SF + 1 BYE SF
      await (service as any).generateSingleEliminationBracket(T, [PLAYERS[0], PLAYERS[1], PLAYERS[2]]);

      const [call] = prisma.match.createMany.mock.calls;
      const matches = call[0].data as any[];

      const byeMatch = matches.find((m) => m.isBye);
      expect(byeMatch).toBeDefined();
      expect(byeMatch!.status).toBe(MatchStatus.COMPLETED);
      expect(byeMatch!.winnerId).toBeDefined();
      expect(byeMatch!.winnerId).not.toBeNull();

      const realMatch = matches.find((m) => !m.isBye);
      expect(realMatch).toBeDefined();
      expect(realMatch!.status).toBeUndefined(); // PENDING è il default (non impostato)
      expect(realMatch!.winnerId).toBeUndefined();
    });
  });

  // ── 3. Swiss — completeness check ──────────────────────────────────────────

  describe('areAllSwissMatchesCompleted', () => {
    it('tutti i match Swiss completati → true', async () => {
      prisma.match.count.mockResolvedValue(0); // 0 match aperti

      const result = await (service as any).areAllSwissMatchesCompleted(T);

      expect(result).toBe(true);
      expect(prisma.match.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tournamentId: T,
            phase: 'SWISS',
            status: { not: MatchStatus.COMPLETED },
            isBye: false,
          }),
        }),
      );
    });

    it('match Swiss ancora aperto → false', async () => {
      prisma.match.count.mockResolvedValue(1); // 1 match aperto

      const result = await (service as any).areAllSwissMatchesCompleted(T);

      expect(result).toBe(false);
    });
  });

  describe('checkSwissPhase — blocco top-cut con match aperti', () => {
    it('ultimo turno Swiss con match ancora aperti → NO top-cut generato', async () => {
      const config = { swissRounds: 3, topCut: 4 };
      const currentRound = 3; // siamo all'ultimo turno Swiss

      // Match aperti nel turno 3 Swiss: 0 (controllo per-round OK)
      prisma.match.count
        .mockResolvedValueOnce(0)  // openInRound: nessun match aperto nel round 3
        .mockResolvedValueOnce(0)  // knockoutExists: nessun knockout ancora
        .mockResolvedValueOnce(1); // areAllSwissMatchesCompleted: 1 match aperto in turni precedenti

      await (service as any).checkSwissPhase(T, currentRound, config);

      // generateSwissTopCut NON deve essere chiamato
      // (verificato via tournamentStanding.findMany che è chiamata da generateSwissTopCut)
      expect(prisma.tournamentStanding.findMany).not.toHaveBeenCalled();
    });

    it('tutti i turni Swiss completi → top-cut generato', async () => {
      const config = { swissRounds: 3, topCut: 4 };
      const currentRound = 3;

      prisma.match.count
        .mockResolvedValueOnce(0)  // openInRound: nessun match aperto nel round 3
        .mockResolvedValueOnce(0)  // knockoutExists: nessun knockout
        .mockResolvedValueOnce(0); // areAllSwissMatchesCompleted: 0 match aperti → tutti done

      prisma.tournamentStanding.findMany.mockResolvedValue(
        PLAYERS.slice(0, 4).map((uid) => ({ userId: uid })),
      );
      prisma.match.createMany.mockResolvedValue({ count: 2 });

      await (service as any).checkSwissPhase(T, currentRound, config);

      expect(prisma.tournamentStanding.findMany).toHaveBeenCalled();
      expect(prisma.match.createMany).toHaveBeenCalled();
    });

    it('currentRound < swissRounds → genera prossimo turno Swiss senza check completeness', async () => {
      const config = { swissRounds: 3, topCut: 4 };
      const currentRound = 2; // non ancora all'ultimo turno

      // openInRound: 0 match aperti nel turno 2
      prisma.match.count.mockResolvedValueOnce(0);

      // generateSwissRound chiede standings (round > 1) + match già giocati
      prisma.tournamentStanding.findMany.mockResolvedValue(
        PLAYERS.slice(0, 4).map((uid) => ({ userId: uid })),
      );
      prisma.match.findMany.mockResolvedValue([]); // nessun match precedente per prevenzione rematch

      prisma.match.createMany.mockResolvedValue({ count: 2 });

      await (service as any).checkSwissPhase(T, currentRound, config);

      // Deve aver generato il turno 3 (via generateSwissRound → standings + createMany)
      expect(prisma.tournamentStanding.findMany).toHaveBeenCalled();
      expect(prisma.match.createMany).toHaveBeenCalled();
    });

    it('currentRound null (match top-cut knockout) → delega a checkKnockoutPhaseAdvancement', async () => {
      const config = { swissRounds: 3, topCut: 4 };

      // Mock per checkKnockoutPhaseAdvancement
      prisma.match.findMany.mockResolvedValue([]); // nessun knockout match → return subito

      await (service as any).checkSwissPhase(T, null, config);

      // findMany è stato chiamato (checkKnockoutPhaseAdvancement eseguito)
      expect(prisma.match.findMany).toHaveBeenCalled();
      // createMany NON chiamato (nessun match da creare)
      expect(prisma.match.createMany).not.toHaveBeenCalled();
    });
  });
});
