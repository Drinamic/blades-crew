import { Injectable, Logger } from '@nestjs/common';
import { MissionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  MissionCondition,
  MissionConditionType,
  MatchMissionContext,
  TournamentMissionContext,
} from './interfaces/mission-condition.interface';

/**
 * MissionEngineService aggiorna il progresso delle missioni in modo deterministico.
 *
 * Funzionamento:
 * 1. A fine match, calcola i delta di progresso per ogni tipo di condizione
 * 2. Aggiorna i record UserMission degli utenti coinvolti
 * 3. Marca la missione come completata se progress >= target
 * 4. Se la missione ha rewardBadgeId → assegna il badge
 *
 * Le missioni DAILY/WEEKLY devono avere expiresAt impostato al momento della
 * creazione del record UserMission (gestito da MissionsService.assignToAll).
 */
@Injectable()
export class MissionEngineService {
  private readonly logger = new Logger(MissionEngineService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ─── Entry points ──────────────────────────────────────────────────────────

  /**
   * Aggiorna le missioni di tutti i giocatori coinvolti in un match concluso.
   */
  async updateAfterMatch(ctx: MatchMissionContext): Promise<void> {
    await Promise.all([
      this.updatePlayerMissions(ctx.winnerId, ctx, true),
      this.updatePlayerMissions(ctx.loserId, ctx, false),
    ]);
  }

  /**
   * Aggiorna le missioni di tipo TOURNAMENT dopo la chiusura di un torneo.
   */
  async updateAfterTournament(ctx: TournamentMissionContext): Promise<void> {
    await Promise.all(
      ctx.participantIds.map((userId) =>
        this.updatePlayerTournamentMissions(userId, userId === ctx.winnerId),
      ),
    );
  }

  // ─── Logica per giocatore ──────────────────────────────────────────────────

  private async updatePlayerMissions(
    userId: string,
    ctx: MatchMissionContext,
    isWinner: boolean,
  ): Promise<void> {
    // Missioni attive dell'utente non ancora completate (escludi TOURNAMENT qui)
    const userMissions = await this.prisma.userMission.findMany({
      where: {
        userId,
        completed: false,
        mission: {
          isActive: true,
          type: { not: MissionType.TOURNAMENT },
        },
        // Escludi missioni scadute
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      include: { mission: true },
    });

    for (const um of userMissions) {
      const condition = um.mission.condition as unknown as MissionCondition;
      const delta = this.calcDeltaForMatch(condition, ctx, userId, isWinner);

      if (delta === 0) continue;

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
        this.logger.log(`Utente ${userId}: missione "${um.mission.name}" completata.`);
        await this.awardMissionReward(userId, um.mission);
      }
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
        this.logger.log(
          `Utente ${userId}: missione torneo "${um.mission.name}" completata.`,
        );
        await this.awardMissionReward(userId, um.mission);
      }
    }
  }

  // ─── Calcolo delta progresso ───────────────────────────────────────────────

  /**
   * Calcola di quanto incrementare il progresso della missione dopo un match.
   * Ritorna 0 se l'evento non contribuisce a questo tipo di condizione.
   */
  private calcDeltaForMatch(
    condition: MissionCondition,
    ctx: MatchMissionContext,
    userId: string,
    isWinner: boolean,
  ): number {
    switch (condition.type as MissionConditionType) {
      case 'matchesWon':
        return isWinner ? 1 : 0;

      case 'roundsPlayed':
        // Conta i round in cui questo utente era player1 o player2
        return ctx.rounds.length;

      case 'extremeFinish':
        return this.countWonRoundsByResult(ctx.rounds, userId, 'EXTREME');

      case 'burstFinish':
        return this.countWonRoundsByResult(ctx.rounds, userId, 'BURST');

      case 'spinFinish':
        return this.countWonRoundsByResult(ctx.rounds, userId, 'SPIN');

      case 'overFinish':
        return this.countWonRoundsByResult(ctx.rounds, userId, 'OVER');

      // Le condizioni torneo non si aggiornano da un match
      case 'tournamentParticipation':
      case 'tournamentWin':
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

  // ─── Ricompense missione ───────────────────────────────────────────────────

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
      // Badge già sbloccato (violazione unique) → silenzioso
    });

    this.logger.log(
      `Badge reward assegnato: missione "${mission.name}", utente ${userId}.`,
    );

    // TODO: notifica push "badge sbloccato" (Firebase FCM — implementazione futura)
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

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
