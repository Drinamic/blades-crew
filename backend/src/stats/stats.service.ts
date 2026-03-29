import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * StatsService aggrega e restituisce statistiche avanzate per utenti,
 * blade e combo. Nessuna logica di scrittura qui: i dati sono aggiornati
 * da RoundsService.updateStatsOnMatchComplete (a fine match).
 */
@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Statistiche utente ───────────────────────────────────────────────────

  /**
   * Statistiche complete di un utente.
   * Include: match, winrate, tornei, winstreak, distribuzione finish.
   */
  async getUserStats(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        totalWins: true,
        totalLosses: true,
        tournamentsWon: true,
        currentWinStreak: true,
        maxWinStreak: true,
        registrations: { select: { tournamentId: true } },
        badges: { include: { badge: { select: { name: true, imageUrl: true } } } },
      },
    });

    if (!user) throw new NotFoundException(`Utente ${userId} non trovato.`);

    const totalMatches = user.totalWins + user.totalLosses;
    const winrate = totalMatches > 0
      ? Math.round((user.totalWins / totalMatches) * 100) / 100
      : 0;

    // Distribuzione risultati round vinti
    const roundDistribution = await this.getRoundDistribution(userId);

    return {
      id: user.id,
      username: user.username,
      avatarUrl: user.avatarUrl,
      totalWins: user.totalWins,
      totalLosses: user.totalLosses,
      totalMatches,
      winrate,
      tournamentsWon: user.tournamentsWon,
      tournamentsPlayed: user.registrations.length,
      currentWinStreak: user.currentWinStreak,
      maxWinStreak: user.maxWinStreak,
      roundDistribution,
      badgesCount: user.badges.length,
      recentBadges: user.badges.slice(0, 3).map((ub) => ub.badge),
    };
  }

  /**
   * Leaderboard globale degli utenti ordinata per vittorie e winrate.
   */
  async getLeaderboard(limit = 20) {
    const users = await this.prisma.user.findMany({
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        totalWins: true,
        totalLosses: true,
        tournamentsWon: true,
        maxWinStreak: true,
      },
      orderBy: [{ totalWins: 'desc' }, { tournamentsWon: 'desc' }],
      take: limit,
    });

    return users.map((u, idx) => ({
      rank: idx + 1,
      ...u,
      totalMatches: u.totalWins + u.totalLosses,
      winrate: u.totalWins + u.totalLosses > 0
        ? Math.round((u.totalWins / (u.totalWins + u.totalLosses)) * 100) / 100
        : 0,
    }));
  }

  // ─── Statistiche blade ────────────────────────────────────────────────────

  /**
   * Statistiche di performance di tutte le blade di un utente.
   * Include winrate, utilizzo, tipo, attributi.
   */
  async getUserBladeStats(userId: string) {
    const blades = await this.prisma.blade.findMany({
      where: { ownerId: userId },
      orderBy: { totalWins: 'desc' },
    });

    return blades.map((blade) => ({
      ...blade,
      totalMatches: blade.totalWins + blade.totalLosses,
      winrate: blade.totalWins + blade.totalLosses > 0
        ? Math.round((blade.totalWins / (blade.totalWins + blade.totalLosses)) * 100) / 100
        : 0,
    }));
  }

  /**
   * Statistiche aggregate blade per tipo (ATTACK, DEFENSE, STAMINA, BALANCE).
   * Utile per capire lo stile di gioco dell'utente.
   */
  async getBladeTypeStats(userId: string) {
    const blades = await this.prisma.blade.findMany({
      where: { ownerId: userId },
      select: { bladeCatalog: { select: { type: true } }, totalWins: true, totalLosses: true, totalUsage: true },
    });

    const byType = new Map<string, { wins: number; losses: number; usage: number }>();

    for (const blade of blades) {
      const cur = byType.get(blade.bladeCatalog.type) ?? { wins: 0, losses: 0, usage: 0 };
      byType.set(blade.bladeCatalog.type, {
        wins: cur.wins + blade.totalWins,
        losses: cur.losses + blade.totalLosses,
        usage: cur.usage + blade.totalUsage,
      });
    }

    return Array.from(byType.entries()).map(([type, stats]) => ({
      type,
      ...stats,
      totalMatches: stats.wins + stats.losses,
      winrate: stats.wins + stats.losses > 0
        ? Math.round((stats.wins / (stats.wins + stats.losses)) * 100) / 100
        : 0,
    }));
  }

  // ─── Statistiche combo ────────────────────────────────────────────────────

  /**
   * Statistiche di performance di tutte le combo di un utente.
   * Ordinate per winrate (minimo 3 partite per essere significativo).
   */
  async getUserComboStats(userId: string) {
    const combos = await this.prisma.combo.findMany({
      where: { userId },
      include: {
        blade: { include: { bladeCatalog: { select: { name: true, type: true } } } },
        racket: { include: { racketCatalog: { select: { name: true, type: true } } } },
        tip: { include: { tipCatalog: { select: { name: true, type: true } } } },
      },
      orderBy: { totalWins: 'desc' },
    });

    return combos.map((combo) => {
      const totalMatches = combo.totalWins + combo.totalLosses;
      return {
        id: combo.id,
        blade: combo.blade?.bladeCatalog,
        racket: combo.racket?.racketCatalog,
        tip: combo.tip?.tipCatalog,
        totalWins: combo.totalWins,
        totalLosses: combo.totalLosses,
        totalUsage: combo.totalUsage,
        totalMatches,
        winrate: totalMatches > 0
          ? Math.round((combo.totalWins / totalMatches) * 100) / 100
          : 0,
        isSignificant: totalMatches >= 3,
      };
    });
  }

  // ─── Statistiche torneo ───────────────────────────────────────────────────

  /**
   * Storico tornei di un utente con risultati e classifiche.
   */
  async getUserTournamentHistory(userId: string) {
    const registrations = await this.prisma.tournamentRegistration.findMany({
      where: { userId },
      include: {
        tournament: {
          select: {
            id: true,
            name: true,
            type: true,
            status: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Recupera le classifiche finali per ogni torneo completato
    const tournamentIds = registrations
      .filter((r) => r.tournament.status === 'COMPLETED')
      .map((r) => r.tournamentId);

    const standings = await this.prisma.tournamentStanding.findMany({
      where: { tournamentId: { in: tournamentIds }, userId },
      select: { tournamentId: true, points: true, wins: true, losses: true },
    });

    const standingsMap = new Map(standings.map((s) => [s.tournamentId, s]));

    return registrations.map((reg) => ({
      tournament: reg.tournament,
      standing: standingsMap.get(reg.tournamentId) ?? null,
    }));
  }

  // ─── Helpers privati ──────────────────────────────────────────────────────

  /** Distribuzione dei tipi di round vinti dall'utente */
  private async getRoundDistribution(userId: string) {
    const results = await this.prisma.round.groupBy({
      by: ['result'],
      where: { winnerId: userId },
      _count: { result: true },
    });

    return results.reduce(
      (acc, r) => {
        acc[r.result] = r._count.result;
        return acc;
      },
      {} as Record<string, number>,
    );
  }
}
