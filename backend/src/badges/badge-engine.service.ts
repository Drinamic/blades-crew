import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { BadgeCondition, BadgeConditionType } from './interfaces/badge-condition.interface';

/**
 * Contesto passato al motore badge dopo il completamento di un match.
 * Contiene tutto il necessario per valutare le condizioni senza query aggiuntive.
 */
export interface MatchBadgeContext {
  winnerId: string;
  loserId: string;
  tournamentId: string;
  /** Round dell'incontro completato, per statistiche per tipo di finish */
  rounds: Array<{
    result: string;
    winnerId: string | null;
  }>;
}

/**
 * BadgeEngineService valuta le condizioni di sblocco badge in modo deterministico.
 * Viene chiamato dopo ogni match concluso e dopo la chiusura di ogni torneo.
 *
 * Principi di design:
 * - Nessuna logica nel client: tutto lato backend.
 * - Idempotente: sbloccare un badge già sbloccato è un no-op sicuro.
 * - Non blocca il flusso principale: badge check è asincrono e best-effort.
 */
@Injectable()
export class BadgeEngineService {
  private readonly logger = new Logger(BadgeEngineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  // ─── Entry points ─────────────────────────────────────────────────────────

  /**
   * Controlla e assegna badge dopo il completamento di un match.
   * Verifica sia il vincitore che il perdente (es. badge partecipazione).
   */
  async checkAfterMatch(ctx: MatchBadgeContext): Promise<void> {
    await Promise.all([
      this.checkUserBadges(ctx.winnerId, ctx),
      this.checkUserBadges(ctx.loserId, ctx),
    ]);
  }

  /**
   * Controlla badge legati al completamento di un torneo.
   * Chiamato dal RoundsService quando lo stato del torneo diventa COMPLETED.
   */
  async checkAfterTournament(tournamentId: string, winnerId: string): Promise<void> {
    // Prendi tutti i partecipanti del torneo
    const registrations = await this.prisma.tournamentRegistration.findMany({
      where: { tournamentId },
      select: { userId: true },
    });

    const playerIds = registrations.map((r) => r.userId);

    await Promise.all(playerIds.map((userId) => this.checkUserBadges(userId, null)));
  }

  // ─── Logica interna ───────────────────────────────────────────────────────

  /**
   * Per un dato utente, verifica tutti i badge non ancora sbloccati
   * e assegna quelli le cui condizioni sono soddisfatte.
   */
  private async checkUserBadges(
    userId: string,
    ctx: MatchBadgeContext | null,
  ): Promise<void> {
    // Badge già sbloccati dall'utente
    const unlockedIds = await this.prisma.userBadge.findMany({
      where: { userId },
      select: { badgeId: true },
    });
    const unlockedSet = new Set(unlockedIds.map((u) => u.badgeId));

    // Badge non ancora sbloccati
    const pendingBadges = await this.prisma.badge.findMany({
      where: { id: { notIn: [...unlockedSet] } },
    });

    if (pendingBadges.length === 0) return;

    // Carica le statistiche utente una sola volta
    const userStats = await this.loadUserStats(userId);

    const toUnlock: string[] = [];

    for (const badge of pendingBadges) {
      const condition = badge.condition as unknown as BadgeCondition;

      try {
        const met = await this.evaluateCondition(
          userId,
          condition,
          userStats,
          ctx,
        );
        if (met) toUnlock.push(badge.id);
      } catch (err) {
        this.logger.warn(
          `Errore nella valutazione badge "${badge.name}" per utente ${userId}: ${err}`,
        );
      }
    }

    if (toUnlock.length === 0) return;

    // Sblocca tutti i badge che soddisfano la condizione (skipDuplicates = sicuro)
    await this.prisma.userBadge.createMany({
      data: toUnlock.map((badgeId) => ({ userId, badgeId })),
      skipDuplicates: true,
    });

    this.logger.log(
      `Utente ${userId}: sbloccati ${toUnlock.length} badge(s).`,
    );

    // Push FCM badge sbloccati (best-effort)
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { fcmToken: true },
    });
    if (user?.fcmToken) {
      const unlockedNames = pendingBadges
        .filter((b) => toUnlock.includes(b.id))
        .map((b) => b.name);
      for (const name of unlockedNames) {
        this.notificationsService
          .sendBadgeUnlocked(user.fcmToken, name)
          .catch((err) => this.logger.warn(`FCM badge push fallito: ${err}`));
      }
    }
  }

  /**
   * Valuta una singola condizione badge rispetto alle statistiche utente.
   * Ritorna true se la condizione è soddisfatta.
   */
  private async evaluateCondition(
    userId: string,
    condition: BadgeCondition,
    stats: UserStatsSnapshot,
    ctx: MatchBadgeContext | null,
  ): Promise<boolean> {
    switch (condition.type as BadgeConditionType) {
      case 'firstWin':
        return stats.totalWins >= 1;

      case 'totalWins':
        return stats.totalWins >= condition.threshold;

      case 'totalLosses':
        return stats.totalLosses >= condition.threshold;

      case 'tournamentsWon':
        return stats.tournamentsWon >= condition.threshold;

      case 'tournamentParticipation':
        return stats.tournamentParticipations >= condition.threshold;

      case 'winStreak':
        return stats.maxWinStreak >= condition.threshold;

      case 'currentWinStreak':
        return stats.currentWinStreak >= condition.threshold;

      case 'totalMatches':
        return stats.totalWins + stats.totalLosses >= condition.threshold;

      case 'extremeFinishes': {
        const count = await this.countRoundsByResult(userId, 'EXTREME');
        return count >= condition.threshold;
      }

      case 'burstFinishes': {
        const count = await this.countRoundsByResult(userId, 'BURST');
        return count >= condition.threshold;
      }

      case 'bladeWins': {
        const count = await this.countBladeWinsByType(userId, condition.bladeType ?? null);
        return count >= condition.threshold;
      }

      case 'comboWinrate': {
        const best = await this.bestComboWinrate(userId, condition.minMatches ?? 5);
        return best >= condition.threshold;
      }

      default:
        this.logger.warn(`Tipo condizione badge sconosciuto: ${(condition as any).type}`);
        return false;
    }
  }

  // ─── Helpers query ────────────────────────────────────────────────────────

  private async loadUserStats(userId: string): Promise<UserStatsSnapshot> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        totalWins: true,
        totalLosses: true,
        tournamentsWon: true,
        currentWinStreak: true,
        maxWinStreak: true,
        registrations: { select: { id: true } },
      },
    });

    if (!user) return emptyStats();

    return {
      totalWins: user.totalWins,
      totalLosses: user.totalLosses,
      tournamentsWon: user.tournamentsWon,
      currentWinStreak: user.currentWinStreak,
      maxWinStreak: user.maxWinStreak,
      tournamentParticipations: user.registrations.length,
    };
  }

  /** Conta round vinti dall'utente con un certo tipo di risultato */
  private async countRoundsByResult(
    userId: string,
    result: string,
  ): Promise<number> {
    return this.prisma.round.count({
      where: { winnerId: userId, result: result as any },
    });
  }

  /** Conta vittorie con blade di un determinato tipo (null = tutte) */
  private async countBladeWinsByType(
    userId: string,
    bladeType: string | null,
  ): Promise<number> {
    // Trova le combo dell'utente con la blade del tipo richiesto
    const combos = await this.prisma.combo.findMany({
      where: {
        userId,
        ...(bladeType ? { blade: { bladeCatalog: { type: bladeType as any } } } : {}),
      },
      select: { id: true, totalWins: true },
    });

    return combos.reduce((sum, c) => sum + c.totalWins, 0);
  }

  /** Ritorna il winrate migliore tra tutte le combo dell'utente */
  private async bestComboWinrate(
    userId: string,
    minMatches: number,
  ): Promise<number> {
    const combos = await this.prisma.combo.findMany({
      where: { userId },
      select: { totalWins: true, totalLosses: true },
    });

    let best = 0;

    for (const combo of combos) {
      const total = combo.totalWins + combo.totalLosses;
      if (total < minMatches) continue;
      const wr = combo.totalWins / total;
      if (wr > best) best = wr;
    }

    return best;
  }
}

// ─── Tipi interni ─────────────────────────────────────────────────────────────

interface UserStatsSnapshot {
  totalWins: number;
  totalLosses: number;
  tournamentsWon: number;
  currentWinStreak: number;
  maxWinStreak: number;
  tournamentParticipations: number;
}

function emptyStats(): UserStatsSnapshot {
  return {
    totalWins: 0,
    totalLosses: 0,
    tournamentsWon: 0,
    currentWinStreak: 0,
    maxWinStreak: 0,
    tournamentParticipations: 0,
  };
}
