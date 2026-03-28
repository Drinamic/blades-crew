/**
 * Definizione centralizzata di tutti gli eventi WebSocket emessi dal server.
 *
 * Convenzione:
 *   Evento emesso dal server   → snake_case con prefisso "tournament:" o "match:"
 *   Evento ricevuto dal client → snake_case con prefisso "client:"
 *
 * Il frontend si iscrive a questi eventi tramite socket.io client.
 */

// ─── Nomi eventi (server → client) ──────────────────────────────────────────

export const WsEvent = {
  // Tornei
  TOURNAMENT_STARTED: 'tournament:started',
  TOURNAMENT_BRACKET_UPDATED: 'tournament:bracket_updated',
  TOURNAMENT_STANDINGS_UPDATED: 'tournament:standings_updated',
  TOURNAMENT_COMPLETED: 'tournament:completed',
  TOURNAMENT_PHASE_ADVANCED: 'tournament:phase_advanced',

  // Match
  MATCH_OPENED: 'match:opened',
  MATCH_UPDATED: 'match:updated',
  MATCH_COMPLETED: 'match:completed',

  // Round
  ROUND_ADDED: 'round:added',
  SCORE_UPDATED: 'score:updated',

  // Errori e info
  ERROR: 'error',
  JOINED_ROOM: 'joined_room',
  LEFT_ROOM: 'left_room',
} as const;

export type WsEventType = (typeof WsEvent)[keyof typeof WsEvent];

// ─── Nomi eventi (client → server) ──────────────────────────────────────────

export const WsClientEvent = {
  JOIN_TOURNAMENT: 'client:join_tournament',
  LEAVE_TOURNAMENT: 'client:leave_tournament',
} as const;

// ─── Payload tipi ────────────────────────────────────────────────────────────

export interface WsTournamentStartedPayload {
  tournamentId: string;
  name: string;
  type: string;
  matchCount: number;
}

export interface WsBracketUpdatedPayload {
  tournamentId: string;
  /** Lista match aggiornata (solo campi essenziali per il frontend) */
  matches: WsMatchSummary[];
}

export interface WsStandingsUpdatedPayload {
  tournamentId: string;
  standings: WsStandingEntry[];
}

export interface WsTournamentCompletedPayload {
  tournamentId: string;
  name: string;
  winnerId: string;
  winnerUsername: string;
}

export interface WsPhaseAdvancedPayload {
  tournamentId: string;
  /** Es. "GROUPS_TO_KNOCKOUT" | "SWISS_NEXT_ROUND" | "SWISS_TOP_CUT" */
  transition: string;
  /** Nuovo turno Swiss se applicabile */
  newRound?: number;
}

export interface WsMatchOpenedPayload {
  tournamentId: string;
  match: WsMatchSummary;
}

export interface WsMatchUpdatedPayload {
  tournamentId: string;
  match: WsMatchSummary;
}

export interface WsMatchCompletedPayload {
  tournamentId: string;
  matchId: string;
  winnerId: string;
  winnerUsername: string;
  player1Score: number;
  player2Score: number;
}

export interface WsRoundAddedPayload {
  tournamentId: string;
  matchId: string;
  round: WsRoundSummary;
}

export interface WsScoreUpdatedPayload {
  tournamentId: string;
  matchId: string;
  player1Id: string;
  player2Id: string;
  player1Score: number;
  player2Score: number;
  /** true se il match è appena stato chiuso da questo round */
  matchCompleted: boolean;
  winnerId: string | null;
}

export interface WsErrorPayload {
  message: string;
  code?: string;
}

// ─── Strutture dati compatte per il frontend ─────────────────────────────────

export interface WsMatchSummary {
  id: string;
  tournamentId: string;
  player1Id: string;
  player1Username: string;
  player2Id: string;
  player2Username: string;
  player1Score: number;
  player2Score: number;
  status: string;
  winnerId: string | null;
  phase: string | null;
  groupId: string | null;
  roundNumber: number | null;
  isBye: boolean;
}

export interface WsStandingEntry {
  userId: string;
  username: string;
  groupId: string;
  points: number;
  wins: number;
  losses: number;
  pointDiff: number;
}

export interface WsRoundSummary {
  id: string;
  matchId: string;
  roundNumber: number;
  result: string;
  points: number;
  winnerId: string | null;
  combo1Id: string;
  combo2Id: string;
}
