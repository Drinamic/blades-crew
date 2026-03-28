/**
 * Tipi di evento che possono incrementare il progresso di una missione.
 * Valutati dal MissionEngineService a fine match o fine torneo.
 */
export type MissionConditionType =
  | 'matchesWon'             // Vinci N match
  | 'roundsPlayed'           // Gioca N round (sia vittorie che sconfitte)
  | 'extremeFinish'          // Ottieni N extreme finish come vincitore
  | 'burstFinish'            // Ottieni N burst finish come vincitore
  | 'spinFinish'             // Ottieni N spin finish come vincitore
  | 'overFinish'             // Ottieni N over finish come vincitore
  | 'tournamentParticipation'// Partecipa a N tornei
  | 'tournamentWin';         // Vinci N tornei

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
