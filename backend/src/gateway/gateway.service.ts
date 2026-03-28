import { Injectable, Logger } from '@nestjs/common';
import { Server } from 'socket.io';
import {
  WsEvent,
  WsBracketUpdatedPayload,
  WsMatchCompletedPayload,
  WsMatchOpenedPayload,
  WsMatchUpdatedPayload,
  WsPhaseAdvancedPayload,
  WsRoundAddedPayload,
  WsScoreUpdatedPayload,
  WsStandingsUpdatedPayload,
  WsTournamentCompletedPayload,
  WsTournamentStartedPayload,
  WsMatchSummary,
  WsStandingEntry,
  WsRoundSummary,
} from './events/tournament.events';
import { PrismaService } from '../prisma/prisma.service';

/**
 * GatewayService — servizio di emissione eventi WebSocket.
 *
 * Viene iniettato dai moduli di dominio (RoundsService, TournamentsService)
 * per emettere eventi realtime dopo ogni operazione critica.
 *
 * Pattern: ogni metodo pubblico "emit*" carica i dati freschi da DB
 * e li trasmette alla room del torneo corrispondente.
 * I client si iscrivono alle room via evento "client:join_tournament".
 */
@Injectable()
export class GatewayService {
  private readonly logger = new Logger(GatewayService.name);

  /** Riferimento al server Socket.IO iniettato dal Gateway dopo l'init */
  private server: Server | null = null;

  constructor(private readonly prisma: PrismaService) {}

  // ─── Setup ───────────────────────────────────────────────────────────────

  /**
   * Registra il riferimento al Server Socket.IO.
   * Chiamato da TournamentGateway.afterInit().
   */
  setServer(server: Server): void {
    this.server = server;
  }

  // ─── Tornei ──────────────────────────────────────────────────────────────

  /**
   * Emette "tournament:started" alla room del torneo.
   * Chiamato da TournamentsService.startTournament().
   */
  async emitTournamentStarted(tournamentId: string): Promise<void> {
    const tournament = await this.prisma.tournament.findUnique({
      where: { id: tournamentId },
      select: {
        id: true,
        name: true,
        type: true,
        _count: { select: { matches: true } },
      },
    });
    if (!tournament) return;

    const payload: WsTournamentStartedPayload = {
      tournamentId: tournament.id,
      name: tournament.name,
      type: tournament.type,
      matchCount: tournament._count.matches,
    };

    this.emit(tournamentId, WsEvent.TOURNAMENT_STARTED, payload);
  }

  /**
   * Emette "tournament:bracket_updated" con tutti i match aggiornati.
   * Chiamato dopo generazione bracket o avanzamento di fase.
   */
  async emitBracketUpdated(tournamentId: string): Promise<void> {
    const matches = await this.loadMatchSummaries(tournamentId);
    const payload: WsBracketUpdatedPayload = { tournamentId, matches };
    this.emit(tournamentId, WsEvent.TOURNAMENT_BRACKET_UPDATED, payload);
  }

  /**
   * Emette "tournament:standings_updated" con la classifica aggiornata.
   * Chiamato dopo ogni match completato.
   */
  async emitStandingsUpdated(tournamentId: string): Promise<void> {
    const standings = await this.loadStandings(tournamentId);
    const payload: WsStandingsUpdatedPayload = { tournamentId, standings };
    this.emit(tournamentId, WsEvent.TOURNAMENT_STANDINGS_UPDATED, payload);
  }

  /**
   * Emette "tournament:completed" quando il torneo si chiude.
   * Chiamato da RoundsService.checkTournamentCompletion().
   */
  async emitTournamentCompleted(
    tournamentId: string,
    winnerId: string,
  ): Promise<void> {
    const [tournament, winner] = await Promise.all([
      this.prisma.tournament.findUnique({
        where: { id: tournamentId },
        select: { name: true },
      }),
      this.prisma.user.findUnique({
        where: { id: winnerId },
        select: { username: true },
      }),
    ]);
    if (!tournament || !winner) return;

    const payload: WsTournamentCompletedPayload = {
      tournamentId,
      name: tournament.name,
      winnerId,
      winnerUsername: winner.username,
    };

    this.emit(tournamentId, WsEvent.TOURNAMENT_COMPLETED, payload);
  }

  /**
   * Emette "tournament:phase_advanced" + bracket aggiornato.
   * Chiamato dopo transizioni di fase (gironi → knockout, Swiss round, ecc.).
   */
  async emitPhaseAdvanced(
    tournamentId: string,
    transition: string,
    newRound?: number,
  ): Promise<void> {
    const payload: WsPhaseAdvancedPayload = {
      tournamentId,
      transition,
      newRound,
    };
    this.emit(tournamentId, WsEvent.TOURNAMENT_PHASE_ADVANCED, payload);

    // Invia anche il bracket aggiornato contestualmente
    await this.emitBracketUpdated(tournamentId);
  }

  // ─── Match ───────────────────────────────────────────────────────────────

  /**
   * Emette "match:opened" quando un match passa da PENDING a IN_PROGRESS.
   */
  async emitMatchOpened(tournamentId: string, matchId: string): Promise<void> {
    const match = await this.loadMatchSummary(matchId);
    if (!match) return;

    const payload: WsMatchOpenedPayload = { tournamentId, match };
    this.emit(tournamentId, WsEvent.MATCH_OPENED, payload);
  }

  /**
   * Emette "match:updated" con i dati aggiornati del match.
   * Generico: usato quando cambiano score o status senza completamento.
   */
  async emitMatchUpdated(tournamentId: string, matchId: string): Promise<void> {
    const match = await this.loadMatchSummary(matchId);
    if (!match) return;

    const payload: WsMatchUpdatedPayload = { tournamentId, match };
    this.emit(tournamentId, WsEvent.MATCH_UPDATED, payload);
  }

  /**
   * Emette "match:completed" quando il match si chiude (score >= 4).
   */
  async emitMatchCompleted(
    tournamentId: string,
    matchId: string,
  ): Promise<void> {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      include: { winner: { select: { username: true } } },
    });
    if (!match || !match.winnerId || !match.winner) return;

    const payload: WsMatchCompletedPayload = {
      tournamentId,
      matchId,
      winnerId: match.winnerId,
      winnerUsername: match.winner.username,
      player1Score: match.player1Score,
      player2Score: match.player2Score,
    };

    this.emit(tournamentId, WsEvent.MATCH_COMPLETED, payload);
  }

  // ─── Round / Score ────────────────────────────────────────────────────────

  /**
   * Emette "round:added" e "score:updated" dopo ogni round inserito dall'admin.
   * È il metodo principale chiamato da RoundsService.submitRound().
   */
  async emitRoundAdded(
    tournamentId: string,
    matchId: string,
    roundId: string,
    matchCompleted: boolean,
  ): Promise<void> {
    const [round, match] = await Promise.all([
      this.prisma.round.findUnique({
        where: { id: roundId },
        select: {
          id: true,
          matchId: true,
          roundNumber: true,
          result: true,
          points: true,
          winnerId: true,
          combo1Id: true,
          combo2Id: true,
        },
      }),
      this.prisma.match.findUnique({
        where: { id: matchId },
        select: {
          player1Id: true,
          player2Id: true,
          player1Score: true,
          player2Score: true,
          winnerId: true,
        },
      }),
    ]);

    if (!round || !match) return;

    const roundPayload: WsRoundAddedPayload = {
      tournamentId,
      matchId,
      round: round as WsRoundSummary,
    };
    this.emit(tournamentId, WsEvent.ROUND_ADDED, roundPayload);

    const scorePayload: WsScoreUpdatedPayload = {
      tournamentId,
      matchId,
      player1Id: match.player1Id,
      player2Id: match.player2Id,
      player1Score: match.player1Score,
      player2Score: match.player2Score,
      matchCompleted,
      winnerId: match.winnerId,
    };
    this.emit(tournamentId, WsEvent.SCORE_UPDATED, scorePayload);
  }

  // ─── Utility private ─────────────────────────────────────────────────────

  /**
   * Emette un evento a tutti i client nella room del torneo.
   * Logga un warning se il server non è ancora inizializzato.
   */
  private emit(tournamentId: string, event: string, payload: unknown): void {
    if (!this.server) {
      this.logger.warn(
        `GatewayService: tentativo di emissione "${event}" prima dell'inizializzazione del server.`,
      );
      return;
    }

    const room = `tournament:${tournamentId}`;
    this.server.to(room).emit(event, payload);
    this.logger.debug(`[WS] ${event} → room ${room}`);
  }

  /** Carica il summary di un singolo match per i payload WS */
  private async loadMatchSummary(matchId: string): Promise<WsMatchSummary | null> {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      include: {
        player1: { select: { username: true } },
        player2: { select: { username: true } },
      },
    });
    if (!match) return null;

    return {
      id: match.id,
      tournamentId: match.tournamentId,
      player1Id: match.player1Id,
      player1Username: match.player1.username,
      player2Id: match.player2Id,
      player2Username: match.player2.username,
      player1Score: match.player1Score,
      player2Score: match.player2Score,
      status: match.status,
      winnerId: match.winnerId,
      phase: match.phase,
      groupId: match.groupId,
      roundNumber: match.roundNumber,
      isBye: match.isBye,
    };
  }

  /** Carica tutti i match di un torneo come summaries WS */
  private async loadMatchSummaries(tournamentId: string): Promise<WsMatchSummary[]> {
    const matches = await this.prisma.match.findMany({
      where: { tournamentId },
      include: {
        player1: { select: { username: true } },
        player2: { select: { username: true } },
      },
      orderBy: [{ roundNumber: 'asc' }, { groupId: 'asc' }, { createdAt: 'asc' }],
    });

    return matches.map((m) => ({
      id: m.id,
      tournamentId: m.tournamentId,
      player1Id: m.player1Id,
      player1Username: m.player1.username,
      player2Id: m.player2Id,
      player2Username: m.player2.username,
      player1Score: m.player1Score,
      player2Score: m.player2Score,
      status: m.status,
      winnerId: m.winnerId,
      phase: m.phase,
      groupId: m.groupId,
      roundNumber: m.roundNumber,
      isBye: m.isBye,
    }));
  }

  /** Carica la classifica completa di un torneo */
  private async loadStandings(tournamentId: string): Promise<WsStandingEntry[]> {
    const standings = await this.prisma.tournamentStanding.findMany({
      where: { tournamentId },
      include: { user: { select: { username: true } } },
      orderBy: [
        { groupId: 'asc' },
        { points: 'desc' },
        { wins: 'desc' },
        { pointDiff: 'desc' },
      ],
    });

    return standings.map((s) => ({
      userId: s.userId,
      username: s.user.username,
      groupId: s.groupId,
      points: s.points,
      wins: s.wins,
      losses: s.losses,
      pointDiff: s.pointDiff,
    }));
  }
}
