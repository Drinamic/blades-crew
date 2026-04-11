import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';

/**
 * Mock for GatewayService.
 * Replaces all emit* methods with jest spies that record calls
 * without requiring a real Socket.IO server.
 */
@Injectable()
export class MockGatewayService {
  /** Spy-able list of all emitted events for assertions. */
  readonly emittedEvents: Array<{ event: string; tournamentId: string; payload: unknown }> = [];

  setServer(_server: Server): void {
    // no-op
  }

  private record(event: string, tournamentId: string, payload: unknown) {
    this.emittedEvents.push({ event, tournamentId, payload });
  }

  async emitTournamentStarted(tournamentId: string): Promise<void> {
    this.record('tournament:started', tournamentId, {});
  }

  async emitTournamentCompleted(tournamentId: string): Promise<void> {
    this.record('tournament:completed', tournamentId, {});
  }

  async emitMatchOpened(matchId: string): Promise<void> {
    this.record('match:opened', matchId, {});
  }

  async emitMatchCompleted(matchId: string): Promise<void> {
    this.record('match:completed', matchId, {});
  }

  async emitRoundAdded(
    tournamentId: string,
    matchId: string,
    _roundId: string,
    _matchCompleted: boolean,
  ): Promise<void> {
    this.record('round:added', tournamentId, { matchId });
    this.record('score:updated', tournamentId, { matchId });
  }

  async emitScoreUpdated(tournamentId: string, matchId: string): Promise<void> {
    this.record('score:updated', tournamentId, { matchId });
  }

  async emitStandingsUpdated(tournamentId: string): Promise<void> {
    this.record('standings:updated', tournamentId, {});
  }

  async emitPhaseAdvanced(tournamentId: string): Promise<void> {
    this.record('phase:advanced', tournamentId, {});
  }

  async emitBracketUpdated(tournamentId: string): Promise<void> {
    this.record('bracket:updated', tournamentId, {});
  }

  async emitMatchUpdated(matchId: string): Promise<void> {
    this.record('match:updated', matchId, {});
  }

  clearEvents(): void {
    this.emittedEvents.length = 0;
  }
}
