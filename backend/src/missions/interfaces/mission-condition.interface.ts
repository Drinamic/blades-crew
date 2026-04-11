/**
 * Tipi di evento che possono incrementare il progresso di una missione.
 * Valutati dal MissionEngineService a fine match, fine torneo o login.
 */
export type MissionConditionType =
  // ── Match-based ──────────────────────────────────────────────────────────
  | 'matchesWon'             // Vinci N match
  | 'matchesPlayed'          // Gioca N match (vincita o sconfitta)
  | 'roundsPlayed'           // Gioca N round (sia vittorie che sconfitte)
  | 'roundsWon'              // Vinci N round (qualsiasi tipo)
  | 'anyFinish'              // Ottieni N finish di qualsiasi tipo come vincitore
  | 'allFinishTypes'         // Ottieni almeno 1 finish di tutti e 4 i tipi
  | 'extremeFinish'          // Ottieni N extreme finish come vincitore
  | 'burstFinish'            // Ottieni N burst finish come vincitore
  | 'spinFinish'             // Ottieni N spin finish come vincitore
  | 'overFinish'             // Ottieni N over finish come vincitore
  | 'perfectMatch'           // Vinci un match senza che l'avversario vinca un round
  | 'multiBurst'             // Ottieni N burst finish nello stesso match
  // ── Tournament-based ────────────────────────────────────────────────────
  | 'tournamentParticipation'// Partecipa a N tornei
  | 'tournamentWin'          // Vinci N tornei
  // ── Login-based ─────────────────────────────────────────────────────────
  | 'firstLogin'             // Accedi per la prima volta
  | 'firstMatch'             // Gioca il tuo primo match
  | 'dailyStreak'            // Accedi per N giorni consecutivi
  | 'totalLogins';           // Raggiungi N login totali (lifetime)

export interface MissionCondition {
  type: MissionConditionType;
  target: number;            // Valore target per completare la missione
}

/**
 * Contesto evento passato al MissionEngine a fine match.
 */
export interface MatchMissionContext {
  matchId: string;
  tournamentId: string;
  winnerId: string;
  loserId: string;
  rounds: Array<{
    result: string;
    winnerId: string | null;
  }>;
}

/**
 * Contesto evento passato al MissionEngine a fine torneo.
 */
export interface TournamentMissionContext {
  tournamentId: string;
  winnerId: string;
  participantIds: string[];
}

/**
 * Contesto evento passato al MissionEngine al login utente.
 */
export interface LoginMissionContext {
  userId: string;
  loginStreak: number;   // Streak corrente dopo questo login
  isFirstLogin: boolean; // true se lastLoginAt era null prima di questo login
  totalMatches: number;  // Totale match giocati dall'utente
}
