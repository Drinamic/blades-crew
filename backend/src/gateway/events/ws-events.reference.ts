/**
 * ============================================================
 * RIFERIMENTO EVENTI WEBSOCKET — Solo documentazione interna
 * ============================================================
 *
 * Connessione:
 *   const socket = io('http://localhost:3000/tournaments', {
 *     auth: { token: '<JWT>' }
 *   });
 *
 * Per ricevere eventi di un torneo specifico:
 *   socket.emit('client:join_tournament', { tournamentId: 'uuid' });
 *
 * Per smettere di ricevere eventi:
 *   socket.emit('client:leave_tournament', { tournamentId: 'uuid' });
 *
 * ─────────────────────────────────────────────────────────────
 * EVENTI EMESSI DAL SERVER (server → client)
 * ─────────────────────────────────────────────────────────────
 *
 * "joined_room"               → { room: string, tournamentId: string }
 * "left_room"                 → { room: string, tournamentId: string }
 * "error"                     → { message: string, code?: string }
 *
 * "tournament:started"        → WsTournamentStartedPayload
 *   { tournamentId, name, type, matchCount }
 *
 * "tournament:bracket_updated" → WsBracketUpdatedPayload
 *   { tournamentId, matches: WsMatchSummary[] }
 *
 * "tournament:standings_updated" → WsStandingsUpdatedPayload
 *   { tournamentId, standings: WsStandingEntry[] }
 *
 * "tournament:phase_advanced"  → WsPhaseAdvancedPayload
 *   { tournamentId, transition, newRound? }
 *   transition: "GROUPS_TO_KNOCKOUT" | "SWISS_NEXT_ROUND" | "SWISS_TOP_CUT"
 *
 * "tournament:completed"      → WsTournamentCompletedPayload
 *   { tournamentId, name, winnerId, winnerUsername }
 *
 * "match:opened"              → WsMatchOpenedPayload
 *   { tournamentId, match: WsMatchSummary }
 *
 * "match:updated"             → WsMatchUpdatedPayload
 *   { tournamentId, match: WsMatchSummary }
 *
 * "match:completed"           → WsMatchCompletedPayload
 *   { tournamentId, matchId, winnerId, winnerUsername, player1Score, player2Score }
 *
 * "round:added"               → WsRoundAddedPayload
 *   { tournamentId, matchId, round: WsRoundSummary }
 *
 * "score:updated"             → WsScoreUpdatedPayload
 *   { tournamentId, matchId, player1Id, player2Id,
 *     player1Score, player2Score, matchCompleted, winnerId }
 *
 * ─────────────────────────────────────────────────────────────
 * STRUTTURE WsMatchSummary
 * ─────────────────────────────────────────────────────────────
 *   { id, tournamentId, player1Id, player1Username,
 *     player2Id, player2Username, player1Score, player2Score,
 *     status, winnerId, phase, groupId, roundNumber, isBye }
 *
 * STRUTTURE WsRoundSummary
 *   { id, matchId, roundNumber, result, points, winnerId, combo1Id, combo2Id }
 *
 * STRUTTURE WsStandingEntry
 *   { userId, username, groupId, points, wins, losses, pointDiff }
 *
 * ─────────────────────────────────────────────────────────────
 * ESEMPIO COMPLETO (pseudo-codice frontend)
 * ─────────────────────────────────────────────────────────────
 *
 *   socket.on('round:added', (data) => {
 *     console.log('Nuovo round:', data.round);
 *   });
 *
 *   socket.on('score:updated', (data) => {
 *     updateUI(data.player1Score, data.player2Score);
 *     if (data.matchCompleted) showWinner(data.winnerId);
 *   });
 *
 *   socket.on('tournament:standings_updated', (data) => {
 *     refreshLeaderboard(data.standings);
 *   });
 *
 *   socket.on('tournament:completed', (data) => {
 *     showTournamentWinner(data.winnerUsername);
 *   });
 */

export {}; // Modulo vuoto — solo documentazione
