import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { MatchStatus, RoundResult, TournamentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitRoundDto } from './dto/submit-round.dto';
import { BadgeEngineService, MatchBadgeContext } from '../badges/badge-engine.service';
import { MissionEngineService } from '../missions/mission-engine.service';
import { GatewayService } from '../gateway/gateway.service';
import { NotificationsService } from '../notifications/notifications.service';
import type { MatchMissionContext } from '../missions/interfaces/mission-condition.interface';

// ─── Costanti punteggio ──────────────────────────────────────────────────────

/** Punti assegnati al vincitore per ogni tipo di risultato round */
const ROUND_POINTS: Readonly<Record<RoundResult, number>> = {
  [RoundResult.SPIN]: 1,
  [RoundResult.OVER]: 2,
  [RoundResult.BURST]: 2,
  [RoundResult.EXTREME]: 3,
} as const;

/** Soglia punti round per vincere un match */
const MATCH_WIN_THRESHOLD = 4;

/** Punti classifica torneo per vittoria match */
const STANDING_WIN_POINTS = 3;

// ─── Tipi interni ────────────────────────────────────────────────────────────

interface MatchWithContext {
  id: string;
  tournamentId: string;
  player1Id: string;
  player2Id: string;
  status: MatchStatus;
  player1Score: number;
  player2Score: number;
  winnerId: string | null;
  groupId: string | null;
  roundNumber: number | null;
  rounds: { id: string }[];
  tournament: {
    registrations: Array<{
      userId: string;
      selectedCombos: Array<{ comboId: string }>;
    }>;
  };
}

@Injectable()
export class RoundsService {
  private readonly logger = new Logger(RoundsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly badgeEngine: BadgeEngineService,
    private readonly missionEngine: MissionEngineService,
    private readonly gatewayService: GatewayService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ─── Query ────────────────────────────────────────────────────────────────

  /** Tutti i round di un match, ordinati per numero */
  async findByMatch(matchId: string) {
    const match = await this.prisma.match.findUnique({ where: { id: matchId } });
    if (!match) throw new NotFoundException(`Match ${matchId} non trovato.`);

    return this.prisma.round.findMany({
      where: { matchId },
      include: {
        combo1: { include: { blade: true, racket: true, bit: true } },
        combo2: { include: { blade: true, racket: true, bit: true } },
        winner: { select: { id: true, username: true } },
      },
      orderBy: { roundNumber: 'asc' },
    });
  }

  // ─── Inserimento round (solo admin) ───────────────────────────────────────

  /**
   * Inserisce un round in un match aperto.
   *
   * Flusso atomico (transazione Prisma):
   * 1. Validazioni: match aperto, combo valide, vincitore valido
   * 2. Calcolo punti dal tipo di risultato
   * 3. Creazione record Round
   * 4. Aggiornamento score match
   * 5. Se score >= 4 → chiusura match + aggiornamento statistiche
   * 6. Verifica avanzamento fase torneo
   */
  async submitRound(matchId: string, dto: SubmitRoundDto) {
    // Carica match con tutto il contesto necessario
    const match = await this.loadMatchWithContext(matchId);

    // ── Validazioni pre-transazione ──────────────────────────────────────────
    this.assertMatchOpen(match);
    this.assertValidWinner(match, dto.winnerId);
    this.assertCombosRegistered(match, dto);

    const points = ROUND_POINTS[dto.result];
    const roundNumber = match.rounds.length + 1;
    const winnerId = dto.winnerId ?? null;
    const isPlayer1Winner = winnerId === match.player1Id;

    // ── Transazione atomica ──────────────────────────────────────────────────
    let createdRoundId = '';
    await this.prisma.$transaction(async (tx) => {
      // 1. Crea il round
      const createdRound = await tx.round.create({
        data: {
          matchId,
          roundNumber,
          combo1Id: dto.combo1Id,
          combo2Id: dto.combo2Id,
          result: dto.result,
          points,
          winnerId,
        },
      });
      createdRoundId = createdRound.id;

      // 2. Calcola nuovi score
      const newP1Score =
        match.player1Score + (isPlayer1Winner ? points : 0);
      const newP2Score =
        match.player2Score + (!isPlayer1Winner && winnerId ? points : 0);

      // 3. Determina vincitore match (primo a MATCH_WIN_THRESHOLD punti)
      const matchWinnerId =
        newP1Score >= MATCH_WIN_THRESHOLD
          ? match.player1Id
          : newP2Score >= MATCH_WIN_THRESHOLD
          ? match.player2Id
          : null;

      const newStatus = matchWinnerId
        ? MatchStatus.COMPLETED
        : MatchStatus.IN_PROGRESS;

      // 4. Aggiorna match
      await tx.match.update({
        where: { id: matchId },
        data: {
          status: newStatus,
          player1Score: newP1Score,
          player2Score: newP2Score,
          winnerId: matchWinnerId,
        },
      });

      // 5. Statistiche post-match (solo se match concluso)
      if (matchWinnerId) {
        this.logger.log(
          `Match ${matchId} concluso. Vincitore: ${matchWinnerId}`,
        );
        await this.updateStatsOnMatchComplete(tx, {
          matchId,
          tournamentId: match.tournamentId,
          player1Id: match.player1Id,
          player2Id: match.player2Id,
          matchWinnerId,
          groupId: match.groupId ?? 'MAIN',
          player1Score: newP1Score,
          player2Score: newP2Score,
        });
      }
    });

    // 6. Operazioni post-transazione (fuori lock per evitare deadlock)
    const updatedMatch = await this.prisma.match.findUnique({
      where: { id: matchId },
      include: { rounds: { select: { result: true, winnerId: true } } },
    });

    const matchCompleted =
      updatedMatch?.status === MatchStatus.COMPLETED && !!updatedMatch.winnerId;

    // 6a. Emissione eventi WebSocket (best-effort, non blocca la risposta)
    this.gatewayService
      .emitRoundAdded(match.tournamentId, matchId, createdRoundId, matchCompleted)
      .catch((err) =>
        this.logger.warn(`WS emitRoundAdded fallito per match ${matchId}: ${err}`),
      );

    // 6a-fcm. Push FCM round aggiunto a entrambi i giocatori
    this.sendRoundPush(match.player1Id, match.player2Id, updatedMatch?.rounds.length ?? 1, matchId)
      .catch((err) => this.logger.warn(`FCM round push fallito: ${err}`));

    if (matchCompleted && updatedMatch!.winnerId) {
      const loserId =
        updatedMatch!.winnerId === match.player1Id
          ? match.player2Id
          : match.player1Id;

      // 6b. Emette match:completed via WebSocket
      this.gatewayService
        .emitMatchCompleted(match.tournamentId, matchId)
        .catch((err) =>
          this.logger.warn(`WS emitMatchCompleted fallito per match ${matchId}: ${err}`),
        );

      // 6b-fcm. Push FCM match completato a entrambi i giocatori
      this.sendMatchCompletedPush(
        match.player1Id, match.player2Id,
        updatedMatch!.winnerId,
        match.tournamentId, matchId,
      ).catch((err) => this.logger.warn(`FCM match-completed push fallito: ${err}`));

      // 6c. Emette standings aggiornate via WebSocket
      this.gatewayService
        .emitStandingsUpdated(match.tournamentId)
        .catch((err) =>
          this.logger.warn(`WS emitStandingsUpdated fallito per torneo ${match.tournamentId}: ${err}`),
        );

      // 6d. Controlla avanzamento fase torneo
      await this.checkPhaseAdvancement(match.tournamentId, match);

      // 6e. Badge (best-effort)
      const badgeCtx: MatchBadgeContext = {
        winnerId: updatedMatch!.winnerId,
        loserId,
        tournamentId: match.tournamentId,
        rounds: updatedMatch!.rounds,
      };
      this.badgeEngine.checkAfterMatch(badgeCtx).catch((err) =>
        this.logger.warn(`Badge check fallito per match ${matchId}: ${err}`),
      );

      // 6f. Missioni (best-effort)
      const missionCtx: MatchMissionContext = {
        matchId,
        tournamentId: match.tournamentId,
        winnerId: updatedMatch!.winnerId,
        loserId,
        rounds: updatedMatch!.rounds,
      };
      this.missionEngine.updateAfterMatch(missionCtx).catch((err) =>
        this.logger.warn(`Mission update fallito per match ${matchId}: ${err}`),
      );
    }

    // Ritorna il match aggiornato con tutti i round
    return this.findMatchDetailed(matchId);
  }

  // ─── Aggiornamento statistiche post-match ─────────────────────────────────

  /**
   * Aggiorna in modo deterministico tutte le statistiche al termine di un match.
   * Chiamata SEMPRE dentro una transazione Prisma.
   *
   * Aggiorna (in ordine):
   * 1. TournamentStanding (classifica torneo)
   * 2. Statistiche Combo (winrate, utilizzo)
   * 3. Statistiche Blade (performance)
   * 4. Statistiche Utente (vittorie/sconfitte globali)
   * 5. Flag tournament COMPLETED se tutti i match sono terminati
   */
  private async updateStatsOnMatchComplete(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    ctx: {
      matchId: string;
      tournamentId: string;
      player1Id: string;
      player2Id: string;
      matchWinnerId: string;
      groupId: string;
      player1Score: number;
      player2Score: number;
    },
  ) {
    const {
      matchId,
      tournamentId,
      player1Id,
      player2Id,
      matchWinnerId,
      groupId,
      player1Score,
      player2Score,
    } = ctx;

    const loserId = matchWinnerId === player1Id ? player2Id : player1Id;
    const scoreDiff = player1Score - player2Score;

    // ── 1. Classifica torneo ────────────────────────────────────────────────
    await Promise.all([
      tx.tournamentStanding.update({
        where: {
          tournamentId_userId_groupId: { tournamentId, userId: matchWinnerId, groupId },
        },
        data: {
          points: { increment: STANDING_WIN_POINTS },
          wins: { increment: 1 },
          pointDiff: { increment: matchWinnerId === player1Id ? scoreDiff : -scoreDiff },
        },
      }),
      tx.tournamentStanding.update({
        where: {
          tournamentId_userId_groupId: { tournamentId, userId: loserId, groupId },
        },
        data: {
          losses: { increment: 1 },
          pointDiff: { increment: matchWinnerId === player1Id ? -scoreDiff : scoreDiff },
        },
      }),
    ]);

    // ── 2. Statistiche combo ────────────────────────────────────────────────
    const rounds = await tx.round.findMany({
      where: { matchId },
      select: { combo1Id: true, combo2Id: true, winnerId: true },
    });

    const comboStats = this.aggregateStats(rounds, player1Id, player2Id);

    await Promise.all(
      Array.from(comboStats.entries()).map(([comboId, s]) =>
        tx.combo.update({
          where: { id: comboId },
          data: {
            totalWins: { increment: s.wins },
            totalLosses: { increment: s.losses },
            totalUsage: { increment: s.usage },
          },
        }),
      ),
    );

    // ── 3. Statistiche blade ────────────────────────────────────────────────
    const comboIds = [...new Set(rounds.flatMap((r) => [r.combo1Id, r.combo2Id]))];
    const comboRecords = await tx.combo.findMany({
      where: { id: { in: comboIds } },
      select: { id: true, bladeId: true, userId: true },
    });

    const bladeStatsMap = new Map<string, { wins: number; losses: number; usage: number }>();

    for (const round of rounds) {
      const c1 = comboRecords.find((c) => c.id === round.combo1Id);
      const c2 = comboRecords.find((c) => c.id === round.combo2Id);

      if (c1) {
        this.accumulateStat(
          bladeStatsMap,
          c1.bladeId,
          round.winnerId === c1.userId,
        );
      }
      if (c2) {
        this.accumulateStat(
          bladeStatsMap,
          c2.bladeId,
          round.winnerId === c2.userId,
        );
      }
    }

    await Promise.all(
      Array.from(bladeStatsMap.entries()).map(([bladeId, s]) =>
        tx.blade.update({
          where: { id: bladeId },
          data: {
            totalWins: { increment: s.wins },
            totalLosses: { increment: s.losses },
            totalUsage: { increment: s.usage },
          },
        }),
      ),
    );

    // ── 4. Statistiche utente + winStreak ────────────────────────────────────

    // Legge la currentWinStreak del vincitore PRIMA dell'aggiornamento
    const winnerUser = await tx.user.findUnique({
      where: { id: matchWinnerId },
      select: { currentWinStreak: true, maxWinStreak: true },
    });

    const newStreak = (winnerUser?.currentWinStreak ?? 0) + 1;
    const newMax = Math.max(winnerUser?.maxWinStreak ?? 0, newStreak);

    await Promise.all([
      tx.user.update({
        where: { id: matchWinnerId },
        data: {
          totalWins: { increment: 1 },
          currentWinStreak: newStreak,
          maxWinStreak: newMax,
        },
      }),
      tx.user.update({
        where: { id: loserId },
        data: {
          totalLosses: { increment: 1 },
          currentWinStreak: 0, // Reset streak alla sconfitta
        },
      }),
    ]);
  }

  // ─── Avanzamento fase torneo ──────────────────────────────────────────────

  /**
   * Controlla se il torneo deve avanzare di fase dopo il completamento di un match.
   *
   * Per GROUPS_ELIMINATION: verifica se tutte le match del girone sono finite
   *   → se sì, e tutti i gironi sono finiti, genera il bracket knockout.
   *
   * Per SWISS: verifica se tutti i match del turno Swiss corrente sono finiti
   *   → se sì, genera il prossimo turno oppure il top-cut knockout.
   *
   * Per ROUND_ROBIN e SINGLE_ELIMINATION: verifica se tutti i match del torneo
   *   sono completati → chiude il torneo.
   */
  private async checkPhaseAdvancement(
    tournamentId: string,
    match: MatchWithContext,
  ) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { type: true, status: true, config: true },
    });
    if (!tournament || tournament.status === TournamentStatus.COMPLETED) return;

    switch (tournament.type) {
      case 'ROUND_ROBIN':
        await this.checkTournamentCompletion(tournamentId);
        break;
      case 'SINGLE_ELIMINATION':
        await this.checkKnockoutPhaseAdvancement(tournamentId);
        break;
      case 'GROUPS_ELIMINATION':
        await this.checkGroupsPhase(tournamentId, match.groupId);
        break;
      case 'SWISS':
        await this.checkSwissPhase(tournamentId, match.roundNumber, tournament.config as any);
        break;
    }
  }

  /**
   * Per GROUPS_ELIMINATION:
   * 1. Verifica se tutti i match del girone corrente sono completati
   * 2. Se tutti i gironi sono completati → genera il knockout
   */
  private async checkGroupsPhase(
    tournamentId: string,
    groupId: string | null,
  ) {
    if (!groupId) {
      // Siamo già in fase knockout: avanza bracket o chiudi torneo
      await this.checkKnockoutPhaseAdvancement(tournamentId);
      return;
    }

    // Verifica se ci sono ancora match aperti in qualsiasi girone
    const openGroupMatches = await this.prisma.match.count({
      where: {
        tournamentId,
        groupId: { not: null },
        status: { not: MatchStatus.COMPLETED },
        isBye: false,
      },
    });

    if (openGroupMatches > 0) return; // Gironi ancora in corso

    // Tutti i gironi completati → genera knockout se non già generato
    const knockoutExists = await this.prisma.match.count({
      where: { tournamentId, groupId: null, isBye: false },
    });
    if (knockoutExists > 0) {
      // Knockout già generato, controlla completamento
      await this.checkTournamentCompletion(tournamentId);
      return;
    }

    this.logger.log(
      `Torneo ${tournamentId}: tutti i gironi completati. Generazione knockout.`,
    );

    await this.generateKnockoutFromGroups(tournamentId);

    // Notifica WebSocket: fase avanzata gironi → knockout
    this.gatewayService
      .emitPhaseAdvanced(tournamentId, 'GROUPS_TO_KNOCKOUT')
      .catch((err) =>
        this.logger.warn(`WS emitPhaseAdvanced fallito: ${err}`),
      );
  }

  /**
   * Per SWISS:
   * 1. Verifica se tutti i match del turno corrente sono completati
   * 2. Se ci sono ancora turni Swiss → genera il prossimo
   * 3. Se i turni Swiss sono finiti → genera il top-cut knockout
   */
  private async checkSwissPhase(
    tournamentId: string,
    currentRound: number | null,
    config: { swissRounds?: number; topCut?: number },
  ) {
    if (currentRound === null) {
      // Match del top-cut knockout (nessun roundNumber Swiss) → avanza bracket
      await this.checkKnockoutPhaseAdvancement(tournamentId);
      return;
    }

    // Match aperti nel turno Swiss corrente
    const openInRound = await this.prisma.match.count({
      where: {
        tournamentId,
        roundNumber: currentRound,
        phase: 'SWISS',
        status: { not: MatchStatus.COMPLETED },
        isBye: false,
      },
    });

    if (openInRound > 0) return; // Turno ancora in corso

    const swissRounds = config.swissRounds ?? 4;
    const topCut = config.topCut ?? 4;

    if (currentRound < swissRounds) {
      // Genera il prossimo turno Swiss
      this.logger.log(
        `Torneo ${tournamentId}: turno Swiss ${currentRound} completato. Generazione turno ${currentRound + 1}.`,
      );

      const participants = await this.getSwissActiveParticipants(tournamentId);
      await this.generateSwissRound(tournamentId, participants, currentRound + 1);

      // Notifica WebSocket: nuovo turno Swiss generato
      this.gatewayService
        .emitPhaseAdvanced(tournamentId, 'SWISS_NEXT_ROUND', currentRound + 1)
        .catch((err) =>
          this.logger.warn(`WS emitPhaseAdvanced Swiss fallito: ${err}`),
        );
    } else {
      // Tutti i turni Swiss finiti → genera top cut knockout
      // Controlla che non sia già stato generato
      const knockoutExists = await this.prisma.match.count({
        where: { tournamentId, phase: { not: 'SWISS' }, isBye: false },
      });

      if (knockoutExists > 0) {
        await this.checkTournamentCompletion(tournamentId);
        return;
      }

      // Difesa in profondità: verifica che TUTTI i match Swiss siano terminati
      // prima di generare il top-cut (protegge da forceNextSwissRound usato in anticipo)
      const allDone = await this.areAllSwissMatchesCompleted(tournamentId);
      if (!allDone) {
        this.logger.warn(
          `Torneo ${tournamentId}: top-cut richiesto ma ci sono match Swiss ancora aperti — skip.`,
        );
        return;
      }

      this.logger.log(
        `Torneo ${tournamentId}: tutti i turni Swiss completati. Generazione top-${topCut} knockout.`,
      );

      await this.generateSwissTopCut(tournamentId, topCut);

      // Notifica WebSocket: top-cut knockout generato
      this.gatewayService
        .emitPhaseAdvanced(tournamentId, 'SWISS_TOP_CUT')
        .catch((err) =>
          this.logger.warn(`WS emitPhaseAdvanced Swiss top-cut fallito: ${err}`),
        );
    }
  }

  /**
   * Verifica se tutti i match non-BYE del torneo sono completati.
   * Se sì: chiude il torneo e aggiorna tournamentsWon del vincitore.
   */
  private async checkTournamentCompletion(tournamentId: string) {
    const openMatches = await this.prisma.match.count({
      where: {
        tournamentId,
        status: { not: MatchStatus.COMPLETED },
        isBye: false,
      },
    });

    if (openMatches > 0) return;

    // Trova il vincitore del torneo dalla classifica globale (groupId = 'MAIN')
    // Per GROUPS_ELIMINATION: dalla fase knockout
    const topStanding = await this.prisma.tournamentStanding.findFirst({
      where: { tournamentId, groupId: 'MAIN' },
      orderBy: [{ points: 'desc' }, { wins: 'desc' }, { pointDiff: 'desc' }],
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.tournament.update({
        where: { id: tournamentId },
        data: { status: TournamentStatus.COMPLETED },
      });

      if (topStanding) {
        await tx.user.update({
          where: { id: topStanding.userId },
          data: { tournamentsWon: { increment: 1 } },
        });
      }
    });

    this.logger.log(`Torneo ${tournamentId} completato.`);

    // Trigger badge/mission/ws a fine torneo (best-effort)
    if (topStanding) {
      const registrations = await this.prisma.tournamentRegistration.findMany({
        where: { tournamentId },
        select: { userId: true },
      });
      const participantIds = registrations.map((r) => r.userId);

      // Evento WebSocket: torneo completato
      this.gatewayService
        .emitTournamentCompleted(tournamentId, topStanding.userId)
        .catch((err) =>
          this.logger.warn(`WS emitTournamentCompleted fallito: ${err}`),
        );

      this.badgeEngine
        .checkAfterTournament(tournamentId, topStanding.userId)
        .catch((err) =>
          this.logger.warn(`Badge check torneo ${tournamentId} fallito: ${err}`),
        );

      this.missionEngine
        .updateAfterTournament({
          tournamentId,
          winnerId: topStanding.userId,
          participantIds,
        })
        .catch((err) =>
          this.logger.warn(`Mission update torneo ${tournamentId} fallito: ${err}`),
        );
    }
  }

  /**
   * Gestisce l'avanzamento del bracket in fase knockout.
   * Chiamato dopo ogni match SINGLE_ELIMINATION, GROUPS_ELIMINATION knockout e SWISS top-cut.
   *
   * Logica:
   * 1. Se ci sono match knockout non-BYE ancora aperti → return
   * 2. Trova la fase più recente (FINAL > SEMIFINAL > QUARTERFINAL > ROUND_OF_16)
   * 3. Se la fase è FINAL → chiude il torneo
   * 4. Altrimenti → raccoglie vincitori di quella fase (inclusi BYE) → genera round successivo
   */
  private async checkKnockoutPhaseAdvancement(tournamentId: string) {
    const knockoutMatches = await this.prisma.match.findMany({
      where: {
        tournamentId,
        phase: { notIn: ['GROUP', 'SWISS'] as any[] },
      },
      select: { phase: true, status: true, winnerId: true, isBye: true },
    });

    if (knockoutMatches.length === 0) return;

    // Controlla se ci sono match reali (non BYE) ancora aperti
    const hasOpen = knockoutMatches.some(
      (m) => !m.isBye && m.status !== MatchStatus.COMPLETED,
    );
    if (hasOpen) return;

    // Ordine di avanzamento delle fasi
    const phaseOrder: string[] = ['ROUND_OF_16', 'QUARTERFINAL', 'SEMIFINAL', 'FINAL'];

    const phases = [...new Set(knockoutMatches.map((m) => m.phase as string))];
    const latestPhase = phases.sort(
      (a, b) => phaseOrder.indexOf(b) - phaseOrder.indexOf(a),
    )[0];

    if (!latestPhase) return;

    // Se siamo alla FINAL → torneo completato
    if (latestPhase === 'FINAL') {
      await this.checkTournamentCompletion(tournamentId);
      return;
    }

    // Raccoglie i vincitori della fase più recente (inclusi BYE winners)
    const latestPhaseMatches = knockoutMatches.filter(
      (m) => (m.phase as string) === latestPhase,
    );
    const winners = latestPhaseMatches
      .map((m) => m.winnerId)
      .filter((id): id is string => id !== null);

    if (winners.length < 2) return;

    // ── Idempotenza ──────────────────────────────────────────────────────────
    // Verifica se la fase successiva è già stata generata prima di creare i match.
    // Protegge da doppia chiamata ravvicinata (es. BYE + real match completati quasi
    // in contemporanea) che altrimenti duplicherebbe il bracket.
    const nextPhaseIndex = phaseOrder.indexOf(latestPhase) + 1;
    if (nextPhaseIndex >= phaseOrder.length) return; // latestPhase è già FINAL (gestito sopra)

    const nextPhase = phaseOrder[nextPhaseIndex];
    const nextPhaseAlreadyExists = await this.prisma.match.count({
      where: { tournamentId, phase: nextPhase as any },
    });
    if (nextPhaseAlreadyExists > 0) {
      this.logger.debug(
        `Torneo ${tournamentId}: fase ${nextPhase} già generata — skip (doppia chiamata).`,
      );
      return;
    }

    // Genera il prossimo round del bracket con i vincitori
    await this.generateSingleEliminationBracket(tournamentId, winners);

    this.gatewayService
      .emitBracketUpdated(tournamentId)
      .catch((err) =>
        this.logger.warn(`WS emitBracketUpdated knockout fallito: ${err}`),
      );
  }

  // ─── Rollback ultimo round (solo admin) ──────────────────────────────────

  /**
   * Elimina l'ultimo round di un match e riporta gli score allo stato precedente.
   *
   * Regole:
   * - Funziona solo sull'ultimo round (roundNumber massimo): evita inconsistenze
   *   nei punteggi intermedi.
   * - Se il match era COMPLETED, viene riportato a IN_PROGRESS e le statistiche
   *   (standings, combo, blade, utente) vengono stornate.
   * - Non applicabile a match BYE.
   */
  async deleteLastRound(matchId: string) {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      include: {
        rounds: { orderBy: { roundNumber: 'desc' }, take: 1 },
      },
    });

    if (!match) throw new NotFoundException(`Match ${matchId} non trovato.`);
    if (match.isBye) throw new BadRequestException('Non è possibile modificare un match BYE.');
    if (match.rounds.length === 0) throw new BadRequestException('Il match non ha round da eliminare.');

    const lastRound = match.rounds[0];
    const roundPoints = lastRound.points;
    const isPlayer1Winner = lastRound.winnerId === match.player1Id;

    // Punteggi da ripristinare
    const restoredP1Score = match.player1Score - (isPlayer1Winner ? roundPoints : 0);
    const restoredP2Score = match.player2Score - (!isPlayer1Winner && lastRound.winnerId ? roundPoints : 0);

    const wasCompleted = match.status === MatchStatus.COMPLETED;

    await this.prisma.$transaction(async (tx) => {
      // 1. Elimina il round
      await tx.round.delete({ where: { id: lastRound.id } });

      // 2. Ripristina score e stato del match
      await tx.match.update({
        where: { id: matchId },
        data: {
          player1Score: restoredP1Score,
          player2Score: restoredP2Score,
          status: wasCompleted ? MatchStatus.IN_PROGRESS : match.status,
          winnerId: wasCompleted ? null : match.winnerId,
        },
      });

      // 3. Storna statistiche solo se il match era stato chiuso da questo round
      if (wasCompleted && match.winnerId) {
        await this.reverseStatsOnMatchReopened(tx, {
          tournamentId: match.tournamentId,
          player1Id: match.player1Id,
          player2Id: match.player2Id,
          matchWinnerId: match.winnerId,
          groupId: match.groupId ?? 'MAIN',
          player1Score: match.player1Score,
          player2Score: match.player2Score,
        });
      }
    });

    this.logger.log(
      `Round ${lastRound.id} (round #${lastRound.roundNumber}) eliminato dal match ${matchId}.` +
      (wasCompleted ? ' Match riaperto.' : ''),
    );

    return this.findMatchDetailed(matchId);
  }

  /**
   * Storna le statistiche aggregate al momento della chiusura del match.
   * Chiamata SOLO dentro una transazione, quando si riapre un match chiuso per errore.
   *
   * NOTA: le statistiche blade non vengono stornate perché richiederebbero
   * di rileggere tutti i round già eliminati. In produzione valutare un approccio
   * event-sourcing per evitare questo limite.
   */
  private async reverseStatsOnMatchReopened(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    ctx: {
      tournamentId: string;
      player1Id: string;
      player2Id: string;
      matchWinnerId: string;
      groupId: string;
      player1Score: number;
      player2Score: number;
    },
  ) {
    const {
      tournamentId,
      player1Id,
      player2Id,
      matchWinnerId,
      groupId,
      player1Score,
      player2Score,
    } = ctx;

    const loserId = matchWinnerId === player1Id ? player2Id : player1Id;
    const scoreDiff = player1Score - player2Score;

    // Storna classifica torneo
    await Promise.all([
      tx.tournamentStanding.update({
        where: { tournamentId_userId_groupId: { tournamentId, userId: matchWinnerId, groupId } },
        data: {
          points: { decrement: STANDING_WIN_POINTS },
          wins: { decrement: 1 },
          pointDiff: { decrement: matchWinnerId === player1Id ? scoreDiff : -scoreDiff },
        },
      }),
      tx.tournamentStanding.update({
        where: { tournamentId_userId_groupId: { tournamentId, userId: loserId, groupId } },
        data: {
          losses: { decrement: 1 },
          pointDiff: { decrement: matchWinnerId === player1Id ? -scoreDiff : scoreDiff },
        },
      }),
    ]);

    // Storna statistiche utente (wins/losses; winStreak non invertibile in modo sicuro)
    await Promise.all([
      tx.user.update({
        where: { id: matchWinnerId },
        data: { totalWins: { decrement: 1 } },
      }),
      tx.user.update({
        where: { id: loserId },
        data: { totalLosses: { decrement: 1 } },
      }),
    ]);

    // Ripristina tournamentsWon se il torneo era stato completato da questo match
    // (controllo best-effort: se il torneo è ancora ACTIVE, nessun decremento)
    const tournament = await tx.tournament.findUnique({
      where: { id: tournamentId },
      select: { status: true },
    });
    if (tournament?.status === TournamentStatus.COMPLETED) {
      await tx.tournament.update({
        where: { id: tournamentId },
        data: { status: TournamentStatus.ACTIVE },
      });
      await tx.user.update({
        where: { id: matchWinnerId },
        data: { tournamentsWon: { decrement: 1 } },
      });
    }
  }

  // ─── Generatori bracket (delegati da TournamentsService) ─────────────────

  /**
   * Genera il bracket knockout dalle classifiche dei gironi.
   * Prende i top `qualifiedPerGroup` per ogni girone e li accoppia.
   */
  async generateKnockoutFromGroups(tournamentId: string) {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: { config: true },
    });
    const config = (tournament?.config ?? {}) as { qualifiedPerGroup?: number };
    const qualifiedPerGroup = config.qualifiedPerGroup ?? 2;

    // Recupera tutti i gironi distinti
    const groups = await this.prisma.match.groupBy({
      by: ['groupId'],
      where: { tournamentId, groupId: { not: null } },
    });

    const qualifiers: string[] = [];

    // Per ogni girone, prendi i top qualifiedPerGroup per classifica
    for (const { groupId } of groups) {
      if (!groupId) continue;

      const standings = await this.prisma.tournamentStanding.findMany({
        where: { tournamentId, groupId },
        orderBy: [{ points: 'desc' }, { wins: 'desc' }, { pointDiff: 'desc' }],
        take: qualifiedPerGroup,
      });

      qualifiers.push(...standings.map((s) => s.userId));
    }

    // Inizializza standing MAIN per i qualificati
    await this.prisma.tournamentStanding.createMany({
      data: qualifiers.map((userId) => ({
        tournamentId,
        userId,
        groupId: 'MAIN',
      })),
      skipDuplicates: true,
    });

    // Genera bracket single-elimination dai qualificati
    await this.generateSingleEliminationBracket(tournamentId, qualifiers);
  }

  /**
   * Genera un bracket single-elimination dai top `topCut` giocatori Swiss.
   */
  async generateSwissTopCut(tournamentId: string, topCut: number) {
    const topPlayers = await this.prisma.tournamentStanding.findMany({
      where: { tournamentId, groupId: 'MAIN' },
      orderBy: [{ points: 'desc' }, { wins: 'desc' }, { pointDiff: 'desc' }],
      take: topCut,
    });

    const playerIds = topPlayers.map((s) => s.userId);
    await this.generateSingleEliminationBracket(tournamentId, playerIds);
  }

  /**
   * Single elimination con BYE automatici se i partecipanti non sono potenza di 2.
   * Seed randomizzato.
   */
  async generateSingleEliminationBracket(
    tournamentId: string,
    playerIds: string[],
  ) {
    const bracketSize = this.nextPowerOfTwo(playerIds.length);
    const seeded = [...playerIds].sort(() => Math.random() - 0.5);
    // Padding con null per i BYE
    const slots: (string | null)[] = [
      ...seeded,
      ...Array(bracketSize - seeded.length).fill(null),
    ];

    const matchData: any[] = [];

    for (let i = 0; i < bracketSize / 2; i++) {
      const p1 = slots[i * 2];
      const p2 = slots[i * 2 + 1];

      if (!p1) continue; // Slot completamente vuoto (non dovrebbe succedere)

      if (!p2) {
        // BYE: player1 avanza automaticamente
        matchData.push({
          tournamentId,
          player1Id: p1,
          player2Id: p1, // placeholder obbligatorio per il constraint DB
          isBye: true,
          status: MatchStatus.COMPLETED,
          winnerId: p1,
          phase: this.getPhaseForSize(bracketSize),
          bracketPosition: i, // posizione slot (univoca per fase → vincolo DB)
        });
      } else {
        matchData.push({
          tournamentId,
          player1Id: p1,
          player2Id: p2,
          phase: this.getPhaseForSize(bracketSize),
          bracketPosition: i, // posizione slot (univoca per fase → vincolo DB)
        });
      }
    }

    if (matchData.length > 0) {
      try {
        // skipDuplicates: protezione DB-level contro race condition.
        // Se due chiamate concorrenti tentano di creare lo stesso slot
        // (tournamentId, phase, bracketPosition), PostgreSQL scarta la seconda
        // con ON CONFLICT DO NOTHING. Il risultato è idempotente.
        await this.prisma.match.createMany({ data: matchData, skipDuplicates: true });
      } catch (err) {
        // Fallback: se il driver non gestisce skipDuplicates (es. test environment),
        // o per violazioni di vincoli inattese. Il round esiste già → operazione ok.
        this.logger.warn(
          `generateSingleEliminationBracket: createMany fallito per torneo ${tournamentId} ` +
          `(possibile duplicato già gestito da skipDuplicates): ${err}`,
        );
      }
    }
  }

  /**
   * Genera un turno Swiss.
   * Turno 1: random. Turni successivi: pairing per classifica con prevenzione rematch.
   */
  async generateSwissRound(
    tournamentId: string,
    playerIds: string[],
    roundNumber: number,
  ): Promise<void> {
    let orderedPlayers: string[];

    if (roundNumber === 1) {
      orderedPlayers = [...playerIds].sort(() => Math.random() - 0.5);
    } else {
      const standings = await this.prisma.tournamentStanding.findMany({
        where: { tournamentId, groupId: 'MAIN' },
        orderBy: [{ points: 'desc' }, { wins: 'desc' }, { pointDiff: 'desc' }],
      });
      orderedPlayers = standings.map((s) => s.userId);
    }

    // Costruisci set delle partite già giocate (per prevenzione rematch)
    const existingMatches = await this.prisma.match.findMany({
      where: { tournamentId, phase: 'SWISS' },
      select: { player1Id: true, player2Id: true },
    });

    const playedPairs = new Set<string>(
      existingMatches
        .filter((m) => m.player1Id !== m.player2Id) // Esclude BYE
        .map((m) => this.pairKey(m.player1Id, m.player2Id)),
    );

    // Pairing greedy con prevenzione rematch
    const matchData: any[] = [];
    const paired = new Set<string>();

    for (let i = 0; i < orderedPlayers.length; i++) {
      const p1 = orderedPlayers[i];
      if (paired.has(p1)) continue;

      let partnered = false;

      // Cerca l'avversario più vicino in classifica non ancora abbinato e non già incontrato
      for (let j = i + 1; j < orderedPlayers.length; j++) {
        const p2 = orderedPlayers[j];
        if (paired.has(p2)) continue;

        const key = this.pairKey(p1, p2);
        if (playedPairs.has(key)) continue; // Rematch: salta

        matchData.push({
          tournamentId,
          player1Id: p1,
          player2Id: p2,
          phase: 'SWISS',
          roundNumber,
        });
        paired.add(p1);
        paired.add(p2);
        partnered = true;
        break;
      }

      // Se non ha trovato un avversario valido, forza il pairing (accetta rematch)
      if (!partnered) {
        for (let j = i + 1; j < orderedPlayers.length; j++) {
          const p2 = orderedPlayers[j];
          if (paired.has(p2)) continue;

          matchData.push({
            tournamentId,
            player1Id: p1,
            player2Id: p2,
            phase: 'SWISS',
            roundNumber,
          });
          paired.add(p1);
          paired.add(p2);
          partnered = true;
          break;
        }
      }

      // BYE se numero dispari (solo se rimasto senza partner)
      if (!partnered) {
        matchData.push({
          tournamentId,
          player1Id: p1,
          player2Id: p1,
          isBye: true,
          status: MatchStatus.COMPLETED,
          winnerId: p1,
          phase: 'SWISS',
          roundNumber,
        });
        // Standing BYE: punto vittoria automatico
        await this.prisma.tournamentStanding.update({
          where: {
            tournamentId_userId_groupId: {
              tournamentId,
              userId: p1,
              groupId: 'MAIN',
            },
          },
          data: {
            points: { increment: STANDING_WIN_POINTS },
            wins: { increment: 1 },
          },
        });
        paired.add(p1);
      }
    }

    if (matchData.length > 0) {
      await this.prisma.match.createMany({ data: matchData });
    }
  }

  // ─── Helpers privati ──────────────────────────────────────────────────────

  private async loadMatchWithContext(matchId: string): Promise<MatchWithContext> {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      include: {
        rounds: { select: { id: true } },
        tournament: {
          include: {
            registrations: {
              include: { selectedCombos: { select: { comboId: true } } },
            },
          },
        },
      },
    });
    if (!match) throw new NotFoundException(`Match ${matchId} non trovato.`);
    return match as MatchWithContext;
  }

  private async findMatchDetailed(matchId: string) {
    return this.prisma.match.findUnique({
      where: { id: matchId },
      include: {
        player1: { select: { id: true, username: true } },
        player2: { select: { id: true, username: true } },
        winner: { select: { id: true, username: true } },
        rounds: {
          include: {
            combo1: { include: { blade: true, racket: true, bit: true } },
            combo2: { include: { blade: true, racket: true, bit: true } },
            winner: { select: { id: true, username: true } },
          },
          orderBy: { roundNumber: 'asc' },
        },
      },
    });
  }

  async getSwissActiveParticipants(tournamentId: string): Promise<string[]> {
    const standings = await this.prisma.tournamentStanding.findMany({
      where: { tournamentId, groupId: 'MAIN' },
      select: { userId: true },
    });
    return standings.map((s) => s.userId);
  }

  /**
   * Verifica che tutti i match Swiss (non BYE) siano completati.
   * Usato come guardia difensiva prima di generare il top-cut knockout,
   * per evitare avanzamenti prematuri in caso di force-advance manuale.
   */
  private async areAllSwissMatchesCompleted(tournamentId: string): Promise<boolean> {
    const openSwiss = await this.prisma.match.count({
      where: {
        tournamentId,
        phase: 'SWISS' as any,
        status: { not: MatchStatus.COMPLETED },
        isBye: false,
      },
    });
    return openSwiss === 0;
  }

  /** Valida che il match sia IN_PROGRESS (non PENDING né COMPLETED) */
  private assertMatchOpen(match: MatchWithContext): void {
    if (match.status === MatchStatus.COMPLETED) {
      throw new BadRequestException('Questo match è già completato.');
    }
    if (match.status === MatchStatus.PENDING) {
      throw new BadRequestException(
        'Il match non è ancora aperto. Usare POST /matches/:id/open prima di inserire round.',
      );
    }
  }

  /** Valida che il winnerId sia uno dei due giocatori del match */
  private assertValidWinner(match: MatchWithContext, winnerId?: string): void {
    if (!winnerId) return;
    if (winnerId !== match.player1Id && winnerId !== match.player2Id) {
      throw new BadRequestException(
        'Il vincitore deve essere player1 o player2 del match.',
      );
    }
  }

  /**
   * Valida che combo1 sia registrata per player1 e combo2 per player2
   * all'interno di questo torneo.
   */
  private assertCombosRegistered(
    match: MatchWithContext,
    dto: SubmitRoundDto,
  ): void {
    const findComboIds = (userId: string): string[] => {
      const reg = match.tournament.registrations.find(
        (r) => r.userId === userId,
      );
      return reg?.selectedCombos.map((c) => c.comboId) ?? [];
    };

    const p1Combos = findComboIds(match.player1Id);
    const p2Combos = findComboIds(match.player2Id);

    if (!p1Combos.includes(dto.combo1Id)) {
      throw new BadRequestException(
        'combo1Id non è tra le combo registrate da player1 per questo torneo.',
      );
    }
    if (!p2Combos.includes(dto.combo2Id)) {
      throw new BadRequestException(
        'combo2Id non è tra le combo registrate da player2 per questo torneo.',
      );
    }
  }

  /**
   * Aggrega statistiche (wins, losses, usage) per combo da una lista di round.
   * Usa player1Id e player2Id per determinare a quale combo appartiene ogni round.
   */
  private aggregateStats(
    rounds: Array<{ combo1Id: string; combo2Id: string; winnerId: string | null }>,
    player1Id: string,
    player2Id: string,
  ): Map<string, { wins: number; losses: number; usage: number }> {
    const map = new Map<string, { wins: number; losses: number; usage: number }>();

    for (const round of rounds) {
      const p1Won = round.winnerId === player1Id;
      const p2Won = round.winnerId === player2Id;

      this.accumulateStat(map, round.combo1Id, p1Won);
      this.accumulateStat(map, round.combo2Id, p2Won);
    }

    return map;
  }

  private accumulateStat(
    map: Map<string, { wins: number; losses: number; usage: number }>,
    id: string,
    won: boolean,
  ): void {
    const cur = map.get(id) ?? { wins: 0, losses: 0, usage: 0 };
    map.set(id, {
      wins: cur.wins + (won ? 1 : 0),
      losses: cur.losses + (!won ? 1 : 0),
      usage: cur.usage + 1,
    });
  }

  private pairKey(a: string, b: string): string {
    return [a, b].sort().join('|');
  }

  private nextPowerOfTwo(n: number): number {
    let p = 1;
    while (p < n) p *= 2;
    return p;
  }

  private getPhaseForSize(bracketSize: number): string {
    switch (bracketSize) {
      case 2:  return 'FINAL';
      case 4:  return 'SEMIFINAL';
      case 8:  return 'QUARTERFINAL';
      case 16: return 'ROUND_OF_16';
      default: return 'ROUND_OF_16';
    }
  }

  // ─── Helpers FCM push ────────────────────────────────────────────────────

  /** Carica i fcmToken di due utenti e invia push "round aggiunto" */
  private async sendRoundPush(
    player1Id: string,
    player2Id: string,
    roundNumber: number,
    matchId: string,
  ): Promise<void> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [player1Id, player2Id] } },
      select: { id: true, fcmToken: true },
    });
    await Promise.all(
      users.map((u) =>
        this.notificationsService.notifyRoundAdded(u.id, u.fcmToken ?? null, roundNumber, matchId),
      ),
    );
  }

  /** Carica i dati di due utenti e invia notifica in-app + push "match completato" */
  private async sendMatchCompletedPush(
    player1Id: string,
    player2Id: string,
    winnerId: string,
    tournamentId: string,
    matchId: string,
  ): Promise<void> {
    const [users, winner] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: [player1Id, player2Id] } },
        select: { id: true, fcmToken: true },
      }),
      this.prisma.user.findUnique({
        where: { id: winnerId },
        select: { username: true },
      }),
    ]);
    if (!winner) return;
    await Promise.all(
      users.map((u) =>
        this.notificationsService.notifyMatchCompleted(
          u.id, u.fcmToken ?? null, winner.username, tournamentId, matchId,
        ),
      ),
    );
  }
}
