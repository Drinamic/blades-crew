/**
 * Registri dei condition handler per tipo di evento.
 *
 * Ogni handler riceve il contesto dell'evento e restituisce il DELTA
 * da aggiungere al progresso della missione.
 *
 * Per aggiungere un nuovo tipo di condizione:
 *  1. Aggiungilo a MissionConditionType nell'interfaccia
 *  2. Aggiungi una entry nel registro appropriato (MATCH / TOURNAMENT / LOGIN)
 *  3. Aggiungi la missione via DB (seed o admin API) — nessun altro cambio richiesto
 */

import {
  MissionCondition,
  MissionConditionType,
  MatchMissionContext,
  LoginMissionContext,
} from '../interfaces/mission-condition.interface';

// ─── Tipi ────────────────────────────────────────────────────────────────────

export type MatchHandler = (
  ctx: MatchMissionContext,
  userId: string,
  isWinner: boolean,
  condition: MissionCondition,
) => number;

export type TournamentHandler = (isWinner: boolean) => number;

export type LoginHandler = (
  ctx: LoginMissionContext,
  condition: MissionCondition,
) => number;

// ─── Helper ───────────────────────────────────────────────────────────────────

function countByResult(
  rounds: MatchMissionContext['rounds'],
  userId: string,
  result: string,
): number {
  return rounds.filter((r) => r.winnerId === userId && r.result === result).length;
}

// ─── Registri ─────────────────────────────────────────────────────────────────

/**
 * Handler per condizioni valutate a fine match.
 * Tipi NON presenti qui (dailyStreak, allFinishTypes, tournament*) vengono
 * ignorati automaticamente restituendo 0.
 */
export const MATCH_HANDLERS: Partial<Record<MissionConditionType, MatchHandler>> = {
  matchesWon: (_, __, isWinner) => (isWinner ? 1 : 0),
  matchesPlayed: () => 1,
  firstMatch: () => 1,
  roundsPlayed: (ctx) => ctx.rounds.length,
  roundsWon: (ctx, userId) => ctx.rounds.filter((r) => r.winnerId === userId).length,
  anyFinish: (ctx, userId) => ctx.rounds.filter((r) => r.winnerId === userId).length,
  extremeFinish: (ctx, userId) => countByResult(ctx.rounds, userId, 'EXTREME'),
  burstFinish: (ctx, userId) => countByResult(ctx.rounds, userId, 'BURST'),
  spinFinish: (ctx, userId) => countByResult(ctx.rounds, userId, 'SPIN'),
  overFinish: (ctx, userId) => countByResult(ctx.rounds, userId, 'OVER'),

  perfectMatch: (ctx, userId, isWinner) => {
    if (!isWinner) return 0;
    const loserId = userId === ctx.winnerId ? ctx.loserId : ctx.winnerId;
    return ctx.rounds.filter((r) => r.winnerId === loserId).length === 0 ? 1 : 0;
  },

  // multiBurst: vinci N burst nello STESSO match (singolo evento binario)
  multiBurst: (ctx, userId, _, condition) => {
    const bursts = countByResult(ctx.rounds, userId, 'BURST');
    return bursts >= condition.target ? 1 : 0;
  },
};

/**
 * Handler per condizioni valutate a fine torneo.
 */
export const TOURNAMENT_HANDLERS: Partial<Record<MissionConditionType, TournamentHandler>> = {
  tournamentParticipation: () => 1,
  tournamentWin: (isWinner) => (isWinner ? 1 : 0),
};

/**
 * Handler per condizioni valutate al login.
 * `dailyStreak` NON è qui: usa logica set-based (progress = streak corrente),
 * non delta, ed è gestita separatamente nel MissionEngineService.
 */
export const LOGIN_HANDLERS: Partial<Record<MissionConditionType, LoginHandler>> = {
  firstLogin: (ctx) => (ctx.isFirstLogin ? 1 : 0),
  totalLogins: () => 1,
};
