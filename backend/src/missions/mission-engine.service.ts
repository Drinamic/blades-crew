import { Injectable, Logger } from '@nestjs/common';
import { MissionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  MissionCondition,
  MissionConditionType,
  MatchMissionContext,
  TournamentMissionContext,
  LoginMissionContext,
} from './interfaces/mission-condition.interface';

/**
 * MissionEngineService aggiorna il progresso delle missioni in modo deterministico.
 *
 * Entry points:
 * - updateAfterMatch()      → chiamato da RoundsService a fine match
 * - updateAfterTournament() → chiamato da RoundsService a fine torneo
 * - updateAfterLogin()      → chiamato da AuthService al login
 *
 * Le missioni DAILY/WEEKLY devono avere expiresAt impostato al momento della
 * creazione del record UserMission (gestito da MissionsService.assignToAll).
 */
@Injectable()
export class MissionEngineService {
  private readonly logger = new Logger(MissionEngineService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ─── Entry points ──────────────────────────────────────────────────────────

  /** Aggiorna le missioni di tutti i giocatori coinvolti in un match concluso. */
  async updateAfterMatch(ctx: MatchMissionContext): Promise<void> {
    await Promise.all([
      this.updatePlayerMissions(ctx.winnerId, ctx, true),
      this.updatePlayerMissions(ctx.loserId, ctx, false),
    ]);
  }

  /** Aggiorna le missioni di tipo TOURNAMENT dopo la chiusura di un torneo. */
  async updateAfterTournament(ctx: TournamentMissionContext): Promise<void> {
    await Promise.all(
      ctx.participantIds.map((userId) =>
        this.updatePlayerTournamentMissions(userId, userId === ctx.winnerId),
      ),
    );
  }

  /** Aggiorna le missioni legate al login (firstLogin, dailyStreak). */
  async updateAfterLogin(ctx: LoginMissionContext): Promise<void> {
    const { userId } = ctx;

    const userMissions = await this.loadActiveMissions(userId, [
      'firstLogin',
      'dailyStreak',
    ]);

    for (const um of userMissions) {
      const condition = um.mission.condition as unknown as MissionCondition;

      if (condition.type === 'dailyStreak') {
        // Per dailyStreak impostiamo il progresso al valore corrente dello streak
        const newProgress = ctx.loginStreak;
        const completed = newProgress >= condition.target;
        await this.prisma.userMission.update({
          where: { id: um.id },
          data: {
            progress: newProgress,
            completed,
            completedAt: completed ? new Date() : null,
          },
        });
        if (completed) {
          this.logger.log(`Missione "${um.mission.name}" completata (dailyStreak).`);
          await this.awardMissionReward(userId, um.mission);
        }
        continue;
      }

      const delta = this.calcDeltaForLogin(condition, ctx);
      if (delta === 0) continue;
      await this.applyDelta(um, userId, delta);
    }
  }

  // ─── Logica per giocatore ──────────────────────────────────────────────────

  private async updatePlayerMissions(
    userId: string,
    ctx: MatchMissionContext,
    isWinner: boolean,
  ): Promise<void> {
    const userMissions = await this.prisma.userMission.findMany({
      where: {
        userId,
        completed: false,
        mission: {
          isActive: true,
          type: { not: MissionType.TOURNAMENT },
        },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      include: { mission: true },
    });

    for (const um of userMissions) {
      const condition = um.mission.condition as unknown as MissionCondition;

      // allFinishTypes è speciale: richiede una query DB per il conteggio
      if (condition.type === 'allFinishTypes') {
        await this.updateAllFinishTypes(um, userId);
        continue;
      }

      const delta = this.calcDeltaForMatch(condition, ctx, userId, isWinner);
      if (delta === 0) continue;

      await this.applyDelta(um, userId, delta);
    }
  }

  private async updatePlayerTournamentMissions(
    userId: string,
    isWinner: boolean,
  ): Promise<void> {
    const userMissions = await this.prisma.userMission.findMany({
      where: {
        userId,
        completed: false,
        mission: { isActive: true, type: MissionType.TOURNAMENT },
      },
      include: { mission: true },
    });

    for (const um of userMissions) {
      const condition = um.mission.condition as unknown as MissionCondition;
      const delta = this.calcDeltaForTournament(condition, isWinner);
      if (delta === 0) continue;
      await this.applyDelta(um, userId, delta);
    }
  }

  // ─── Calcolo delta progresso ───────────────────────────────────────────────

  private calcDeltaForMatch(
    condition: MissionCondition,
    ctx: MatchMissionContext,
    userId: string,
    isWinner: boolean,
  ): number {
    switch (condition.type as MissionConditionType) {
      // ── Vittorie ────────────────────────────────────────────────────────────
      case 'matchesWon':
        return isWinner ? 1 : 0;

      // ── Match giocati ───────────────────────────────────────────────────────
      case 'matchesPlayed':
      case 'firstMatch':
        return 1; // qualunque partecipante, vinto o perso

      // ── Round totali ────────────────────────────────────────────────────────
      case 'roundsPlayed':
        return ctx.rounds.length;

      // ── Round vinti ─────────────────────────────────────────────────────────
      case 'roundsWon':
        return ctx.rounds.filter((r) => r.winnerId === userId).length;

      // ── Finish generici ─────────────────────────────────────────────────────
      case 'anyFinish':
        return ctx.rounds.filter((r) => r.winnerId === userId).length;

      // ── Finish specifici ────────────────────────────────────────────────────
      case 'extremeFinish':
        return this.countWonRoundsByResult(ctx.rounds, userId, 'EXTREME');

      case 'burstFinish':
        return this.countWonRoundsByResult(ctx.rounds, userId, 'BURST');

      case 'spinFinish':
        return this.countWonRoundsByResult(ctx.rounds, userId, 'SPIN');

      case 'overFinish':
        return this.countWonRoundsByResult(ctx.rounds, userId, 'OVER');

      // ── Match perfetto: l'avversario non vince nessun round ─────────────────
      case 'perfectMatch': {
        if (!isWinner) return 0;
        const loserId = userId === ctx.winnerId ? ctx.loserId : ctx.winnerId;
        const loserWonRounds = ctx.rounds.filter((r) => r.winnerId === loserId).length;
        return loserWonRounds === 0 ? 1 : 0;
      }

      // ── Multi-Burst: N burst nello stesso match ──────────────────────────────
      case 'multiBurst': {
        const bursts = this.countWonRoundsByResult(ctx.rounds, userId, 'BURST');
        return bursts >= condition.target ? 1 : 0;
      }

      // ── Tipo condizione torneo/login non valutato qui ────────────────────────
      case 'tournamentParticipation':
      case 'tournamentWin':
      case 'firstLogin':
      case 'dailyStreak':
      case 'allFinishTypes': // gestito separatamente
        return 0;

      default:
        return 0;
    }
  }

  private calcDeltaForTournament(
    condition: MissionCondition,
    isWinner: boolean,
  ): number {
    switch (condition.type as MissionConditionType) {
      case 'tournamentParticipation':
        return 1;
      case 'tournamentWin':
        return isWinner ? 1 : 0;
      default:
        return 0;
    }
  }

  private calcDeltaForLogin(
    condition: MissionCondition,
    ctx: LoginMissionContext,
  ): number {
    switch (condition.type as MissionConditionType) {
      case 'firstLogin':
        return ctx.isFirstLogin ? 1 : 0;

      case 'dailyStreak':
        // Progress = streak corrente; settiamo direttamente tramite override
        return 0; // gestito separatamente sotto

      case 'firstMatch':
        // Non completata ancora e l'utente non ha mai giocato → non fa nulla al login
        return 0;

      default:
        return 0;
    }
  }

  // ─── Handler speciali ─────────────────────────────────────────────────────

  /**
   * allFinishTypes: conta i tipi di finish distinti vinti dall'utente.
   * Il progresso viene impostato come valore assoluto (non delta).
   */
  private async updateAllFinishTypes(
    um: { id: string; progress: number; mission: { name: string; rewardBadgeId: string | null } },
    userId: string,
  ): Promise<void> {
    const distinctTypes = await this.prisma.round.findMany({
      where: { winnerId: userId },
      select: { result: true },
      distinct: ['result'],
    });

    const newProgress = distinctTypes.length;
    if (newProgress <= um.progress) return; // nessun cambiamento

    const target = 4; // tutti e 4 i tipi: SPIN, OVER, BURST, EXTREME
    const completed = newProgress >= target;

    await this.prisma.userMission.update({
      where: { id: um.id },
      data: {
        progress: newProgress,
        completed,
        completedAt: completed ? new Date() : null,
      },
    });

    if (completed) {
      this.logger.log(`Utente: missione "${um.mission.name}" completata (allFinishTypes).`);
      await this.awardMissionReward(userId, um.mission);
    }
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  /**
   * Carica le missioni attive dell'utente non completate per i tipi di condizione indicati.
   */
  private async loadActiveMissions(
    userId: string,
    conditionTypes: MissionConditionType[],
  ) {
    const userMissions = await this.prisma.userMission.findMany({
      where: {
        userId,
        completed: false,
        mission: { isActive: true },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      include: { mission: true },
    });

    return userMissions.filter((um) => {
      const condition = um.mission.condition as unknown as MissionCondition;
      return conditionTypes.includes(condition.type as MissionConditionType);
    });
  }

  /**
   * Applica un delta di progresso a una UserMission e premia se completata.
   */
  private async applyDelta(
    um: {
      id: string;
      progress: number;
      mission: { name: string; rewardBadgeId: string | null; condition: unknown };
    },
    userId: string,
    delta: number,
  ): Promise<void> {
    const condition = um.mission.condition as unknown as MissionCondition;
    const newProgress = um.progress + delta;
    const completed = newProgress >= condition.target;

    await this.prisma.userMission.update({
      where: { id: um.id },
      data: {
        progress: newProgress,
        completed,
        completedAt: completed ? new Date() : null,
      },
    });

    if (completed) {
      this.logger.log(`Missione "${um.mission.name}" completata.`);
      await this.awardMissionReward(userId, um.mission);
    }
  }

  /**
   * Assegna il badge reward di una missione completata (se presente).
   * Idempotente: skipDuplicates previene doppio sblocco.
   */
  private async awardMissionReward(
    userId: string,
    mission: { name: string; rewardBadgeId: string | null },
  ): Promise<void> {
    if (!mission.rewardBadgeId) return;

    await this.prisma.userBadge.create({
      data: { userId, badgeId: mission.rewardBadgeId },
    }).catch(() => {
      // Badge già sbloccato → silenzioso
    });

    this.logger.log(
      `Badge reward assegnato: missione "${mission.name}", utente ${userId}.`,
    );
  }

  private countWonRoundsByResult(
    rounds: Array<{ result: string; winnerId: string | null }>,
    userId: string,
    result: string,
  ): number {
    return rounds.filter(
      (r) => r.winnerId === userId && r.result === result,
    ).length;
  }
}
