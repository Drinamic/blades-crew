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
import {
  MATCH_HANDLERS,
  TOURNAMENT_HANDLERS,
  LOGIN_HANDLERS,
} from './handlers/condition-handlers';

/**
 * MissionEngineService aggiorna il progresso delle missioni in modo deterministico.
 *
 * Entry points:
 * - updateAfterMatch()      → chiamato da RoundsService a fine match
 * - updateAfterTournament() → chiamato da RoundsService a fine torneo
 * - updateAfterLogin()      → chiamato da AuthService al login
 *
 * Estensibilità:
 *   Per aggiungere una nuova condizione, aggiungila in handlers/condition-handlers.ts
 *   nel registro appropriato (MATCH_HANDLERS / TOURNAMENT_HANDLERS / LOGIN_HANDLERS).
 *   Nessuna modifica a questo file è necessaria.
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

  /** Aggiorna le missioni legate al login (firstLogin, dailyStreak, totalLogins). */
  async updateAfterLogin(ctx: LoginMissionContext): Promise<void> {
    const { userId } = ctx;

    const userMissions = await this.loadActiveMissions(userId, [
      'firstLogin',
      'dailyStreak',
      'totalLogins',
    ]);

    for (const um of userMissions) {
      const condition = um.mission.condition as unknown as MissionCondition;

      if (condition.type === 'dailyStreak') {
        await this.applyStreak(um, userId, ctx.loginStreak);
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
        mission: { isActive: true },
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      include: { mission: true },
    });

    for (const um of userMissions) {
      const condition = um.mission.condition as unknown as MissionCondition;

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

  // ─── Calcolo delta (delegato ai handler registry) ─────────────────────────

  private calcDeltaForMatch(
    condition: MissionCondition,
    ctx: MatchMissionContext,
    userId: string,
    isWinner: boolean,
  ): number {
    const handler = MATCH_HANDLERS[condition.type as MissionConditionType];
    return handler ? handler(ctx, userId, isWinner, condition) : 0;
  }

  private calcDeltaForTournament(
    condition: MissionCondition,
    isWinner: boolean,
  ): number {
    const handler = TOURNAMENT_HANDLERS[condition.type as MissionConditionType];
    return handler ? handler(isWinner) : 0;
  }

  private calcDeltaForLogin(
    condition: MissionCondition,
    ctx: LoginMissionContext,
  ): number {
    const handler = LOGIN_HANDLERS[condition.type as MissionConditionType];
    return handler ? handler(ctx, condition) : 0;
  }

  // ─── Handler speciali ─────────────────────────────────────────────────────

  /**
   * dailyStreak: imposta il progresso direttamente al valore corrente dello streak
   * (logica set-based, non delta).
   * Completamento missione e sblocco avatar sono atomici (transazione).
   */
  private async applyStreak(
    um: { id: string; progress: number; mission: { name: string; rewardAvatarId: string | null; condition: unknown } },
    userId: string,
    loginStreak: number,
  ): Promise<void> {
    const condition = um.mission.condition as unknown as MissionCondition;
    const newProgress = Math.max(um.progress, loginStreak);
    if (newProgress === um.progress) return;

    const completed = newProgress >= condition.target;
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.userMission.update({
        where: { id: um.id },
        data: { progress: newProgress, completed, completedAt: completed ? now : null },
      });

      if (completed && um.mission.rewardAvatarId) {
        await tx.avatarCatalog.upsert({
          where: { userId_avatarId: { userId, avatarId: um.mission.rewardAvatarId } },
          create: { userId, avatarId: um.mission.rewardAvatarId, unlocked: true, unlockedAt: now, equipped: false },
          update: { unlocked: true, unlockedAt: now },
        });
      }
    });

    if (completed) {
      this.logger.log(`Missione "${um.mission.name}" completata (dailyStreak).`);
      if (um.mission.rewardAvatarId) {
        this.logger.log(`Avatar sbloccato: missione "${um.mission.name}", utente ${userId}.`);
      }
    }
  }

  /**
   * allFinishTypes: conta i tipi distinti di finish vinti dall'utente.
   * Il progresso viene impostato come valore assoluto (non delta).
   * Completamento missione e sblocco avatar sono atomici (transazione).
   */
  private async updateAllFinishTypes(
    um: { id: string; progress: number; mission: { name: string; rewardAvatarId: string | null; condition: unknown } },
    userId: string,
  ): Promise<void> {
    const condition = um.mission.condition as unknown as MissionCondition;
    const distinctTypes = await this.prisma.round.findMany({
      where: { winnerId: userId },
      select: { result: true },
      distinct: ['result'],
    });

    const newProgress = distinctTypes.length;
    if (newProgress <= um.progress) return;

    const completed = newProgress >= condition.target;
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.userMission.update({
        where: { id: um.id },
        data: { progress: newProgress, completed, completedAt: completed ? now : null },
      });

      if (completed && um.mission.rewardAvatarId) {
        await tx.avatarCatalog.upsert({
          where: { userId_avatarId: { userId, avatarId: um.mission.rewardAvatarId } },
          create: { userId, avatarId: um.mission.rewardAvatarId, unlocked: true, unlockedAt: now, equipped: false },
          update: { unlocked: true, unlockedAt: now },
        });
      }
    });

    if (completed) {
      this.logger.log(`Missione "${um.mission.name}" completata (allFinishTypes).`);
      if (um.mission.rewardAvatarId) {
        this.logger.log(`Avatar sbloccato: missione "${um.mission.name}", utente ${userId}.`);
      }
    }
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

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
   * Incrementa il progresso di una missione di `delta` unità.
   * Completamento missione e sblocco avatar sono atomici (transazione):
   * se l'upsert del catalogo avatar fallisce, il completamento viene rollbackato.
   */
  private async applyDelta(
    um: {
      id: string;
      progress: number;
      mission: { name: string; rewardAvatarId: string | null; condition: unknown };
    },
    userId: string,
    delta: number,
  ): Promise<void> {
    const condition = um.mission.condition as unknown as MissionCondition;
    const newProgress = um.progress + delta;
    const completed = newProgress >= condition.target;
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.userMission.update({
        where: { id: um.id },
        data: { progress: newProgress, completed, completedAt: completed ? now : null },
      });

      if (completed && um.mission.rewardAvatarId) {
        await tx.avatarCatalog.upsert({
          where: { userId_avatarId: { userId, avatarId: um.mission.rewardAvatarId } },
          create: { userId, avatarId: um.mission.rewardAvatarId, unlocked: true, unlockedAt: now, equipped: false },
          update: { unlocked: true, unlockedAt: now },
        });
      }
    });

    if (completed) {
      this.logger.log(`Missione "${um.mission.name}" completata.`);
      if (um.mission.rewardAvatarId) {
        this.logger.log(`Avatar sbloccato: missione "${um.mission.name}", utente ${userId}.`);
      }
    }
  }
}
