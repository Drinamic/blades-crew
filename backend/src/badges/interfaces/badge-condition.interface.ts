/**
 * Tipi di condizione supportati per lo sblocco di un badge.
 * Ogni tipo corrisponde a una logica di verifica nel BadgeEngineService.
 */
export type BadgeConditionType =
  | 'totalWins'              // Vittorie match totali >= soglia
  | 'totalLosses'            // Sconfitte totali >= soglia (badge partecipazione)
  | 'tournamentsWon'         // Tornei vinti >= soglia
  | 'tournamentParticipation'// Tornei a cui ha partecipato >= soglia
  | 'winStreak'              // Winstreak massima mai raggiunta >= soglia
  | 'currentWinStreak'       // Winstreak corrente >= soglia
  | 'extremeFinishes'        // Extreme finish totali >= soglia
  | 'burstFinishes'          // Burst finish totali >= soglia
  | 'totalMatches'           // Match totali giocati >= soglia
  | 'bladeWins'              // Vittorie con una specifica blade >= soglia
  | 'comboWinrate'           // Winrate di una combo >= soglia (su min N partite)
  | 'firstWin';              // Prima vittoria assoluta

export interface BadgeCondition {
  type: BadgeConditionType;
  threshold: number;         // Valore target da raggiungere
  minMatches?: number;       // Minimo partite richieste (per winrate)
  bladeType?: string;        // Filtro per tipo blade (bladeWins)
}
