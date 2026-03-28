import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { MatchStatus, RoundResult, TournamentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SubmitRoundDto } from './dto/submit-round.dto';
import { CreateMatchDto } from './dto/create-match.dto';

/**
 * Punteggi per ogni tipo di risultato round.
 * Definiti come costante per evitare magic numbers nel codice.
 */
const ROUND_POINTS: Record<RoundResult, number> = {
  [RoundResult.SPIN]: 1,
  [RoundResult.OVER]: 2,
  [RoundResult.BURST]: 2,
  [RoundResult.EXTREME]: 3,
};

/** Soglia di punti round per vincere un match */
const MATCH_WIN_THRESHOLD = 4;

@Injectable()
export class MatchesService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── CRUD match ─────────────────────────────────────────────────────────────

  /** Crea match manualmente (es. fase knockout) — solo admin */
  async createMatch(dto: CreateMatchDto) {
    return this.prisma.match.create({
      data: {
        tournamentId: dto.tournamentId,
        player1Id: dto.player1Id,
        player2Id: dto.player2Id,
        phase: dto.phase,
        groupId: dto.groupId,
      },
      include: {
        player1: { select: { id: true, username: true } },
        player2: { select: { id: true, username: true } },
      },
    });
  }

  /** Dettaglio match con tutti i round */
  async findById(id: string) {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: {
        player1: { select: { id: true, username: true } },
        player2: { select: { id: true, username: true } },
        winner: { select: { id: true, username: true } },
        rounds: {
          include: {
            combo1: { include: { blade: true, racket: true, tip: true } },
            combo2: { include: { blade: true, racket: true, tip: true } },
            winner: { select: { id: true, username: true } },
          },
          orderBy: { roundNumber: 'asc' },
        },
      },
    });

    if (!match) throw new NotFoundException(`Match ${id} non trovato.`);
    return match;
  }

  /** Match di un torneo */
  async findByTournament(tournamentId: string) {
    return this.prisma.match.findMany({
      where: { tournamentId },
      include: {
        player1: { select: { id: true, username: true } },
        player2: { select: { id: true, username: true } },
        winner: { select: { id: true, username: true } },
        _count: { select: { rounds: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  // ─── Logica round (CRITICA) ─────────────────────────────────────────────────

  /**
   * Sottomette un round a un match esistente. Solo admin.
   *
   * Flusso:
   * 1. Verifica match aperto e combo valide (appartengono ai giocatori del torneo)
   * 2. Calcola punti dal tipo di risultato
   * 3. Aggiorna punteggio match
   * 4. Se score >= 4 → chiudi match e aggiorna statistiche
   * 5. Statistiche aggiornate: classifica torneo, combo, blade, utente
   */
  async submitRound(matchId: string, dto: SubmitRoundDto) {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      include: {
        tournament: { include: { registrations: { include: { selectedCombos: true } } } },
        rounds: true,
      },
    });

    if (!match) throw new NotFoundException(`Match ${matchId} non trovato.`);
    if (match.status === MatchStatus.COMPLETED) {
      throw new BadRequestException('Questo match è già completato.');
    }

    // Verifica che i combo appartengano ai giocatori iscritti al torneo
    this.validateCombos(match, dto);

    // Determina il vincitore del round
    const winnerId = dto.winnerId ?? null;
    if (winnerId && winnerId !== match.player1Id && winnerId !== match.player2Id) {
      throw new BadRequestException(
        'Il vincitore del round deve essere uno dei due giocatori del match.',
      );
    }

    const points = ROUND_POINTS[dto.result];
    const roundNumber = match.rounds.length + 1;

    // Aggiornamento atomico: crea round + aggiorna punteggio match
    const updatedMatch = await this.prisma.$transaction(async (tx) => {
      // 1. Salva il round
      await tx.round.create({
        data: {
          matchId,
          roundNumber,
          combo1Id: dto.combo1Id,
          combo2Id: dto.combo2Id,
          result: dto.result,
          points,
          winnerId,
        },
      });

      // 2. Aggiorna punteggio match
      const isPlayer1Winner = winnerId === match.player1Id;
      const newPlayer1Score = match.player1Score + (isPlayer1Winner ? points : 0);
      const newPlayer2Score = match.player2Score + (!isPlayer1Winner && winnerId ? points : 0);

      const matchWinnerId =
        newPlayer1Score >= MATCH_WIN_THRESHOLD
          ? match.player1Id
          : newPlayer2Score >= MATCH_WIN_THRESHOLD
          ? match.player2Id
          : null;

      const newStatus = matchWinnerId ? MatchStatus.COMPLETED : MatchStatus.IN_PROGRESS;

      const updated = await tx.match.update({
        where: { id: matchId },
        data: {
          status: newStatus,
          player1Score: newPlayer1Score,
          player2Score: newPlayer2Score,
          winnerId: matchWinnerId,
        },
      });

      // 3. Se il match è concluso → aggiorna tutte le statistiche
      if (matchWinnerId) {
        await this.onMatchCompleted(tx, updated, dto);
      }

      return updated;
    });

    return this.findById(matchId);
  }

  // ─── Aggiornamento statistiche post-match ────────────────────────────────────

  /**
   * Aggiorna in sequenza tutte le statistiche al completamento di un match.
   * NON viene chiamata per singoli round — solo quando il match si chiude.
   *
   * Aggiorna:
   * - TournamentStanding (classifica torneo)
   * - Statistiche combo (totalWins, totalLosses, totalUsage)
   * - Statistiche blade (totalWins, totalLosses, totalUsage)
   * - Statistiche utente (totalWins, totalLosses)
   */
  private async onMatchCompleted(
    tx: any,
    match: { id: string; tournamentId: string; player1Id: string; player2Id: string; winnerId: string | null; groupId: string | null; player1Score: number; player2Score: number },
    dto: SubmitRoundDto,
  ) {
    const { winnerId, player1Id, player2Id, tournamentId, groupId } = match;
    const loserId = winnerId === player1Id ? player2Id : player1Id;

    // ── 1. Classifica torneo ─────────────────────────────────────────────────
    await Promise.all([
      tx.tournamentStanding.update({
        where: {
          tournamentId_userId_groupId: {
            tournamentId,
            userId: winnerId!,
            groupId: groupId ?? null,
          },
        },
        data: {
          points: { increment: 3 }, // Vittoria = 3 punti classifica
          wins: { increment: 1 },
          pointDiff: { increment: match.player1Score - match.player2Score },
        },
      }),
      tx.tournamentStanding.update({
        where: {
          tournamentId_userId_groupId: {
            tournamentId,
            userId: loserId,
            groupId: groupId ?? null,
          },
        },
        data: {
          losses: { increment: 1 },
          pointDiff: { increment: match.player2Score - match.player1Score },
        },
      }),
    ]);

    // ── 2. Statistiche combo ─────────────────────────────────────────────────
    // Recupera combo usate nei round del match
    const rounds = await tx.round.findMany({
      where: { matchId: match.id },
      select: { combo1Id: true, combo2Id: true, winnerId: true },
    });

    const comboStats = new Map<string, { wins: number; losses: number; usage: number }>();

    for (const round of rounds) {
      this.accumulateComboStat(comboStats, round.combo1Id, round.winnerId === player1Id);
      this.accumulateComboStat(comboStats, round.combo2Id, round.winnerId === player2Id);
    }

    await Promise.all(
      Array.from(comboStats.entries()).map(([comboId, stats]) =>
        tx.combo.update({
          where: { id: comboId },
          data: {
            totalWins: { increment: stats.wins },
            totalLosses: { increment: stats.losses },
            totalUsage: { increment: stats.usage },
          },
        }),
      ),
    );

    // ── 3. Statistiche blade ─────────────────────────────────────────────────
    const comboIds = [...new Set(rounds.flatMap((r) => [r.combo1Id, r.combo2Id]))];
    const combos = await tx.combo.findMany({
      where: { id: { in: comboIds } },
      select: { id: true, bladeId: true, userId: true },
    });

    const bladeStats = new Map<string, { wins: number; losses: number; usage: number }>();

    for (const round of rounds) {
      const c1 = combos.find((c) => c.id === round.combo1Id);
      const c2 = combos.find((c) => c.id === round.combo2Id);
      if (c1) this.accumulateComboStat(bladeStats, c1.bladeId, round.winnerId === c1.userId);
      if (c2) this.accumulateComboStat(bladeStats, c2.bladeId, round.winnerId === c2.userId);
    }

    await Promise.all(
      Array.from(bladeStats.entries()).map(([bladeId, stats]) =>
        tx.blade.update({
          where: { id: bladeId },
          data: {
            totalWins: { increment: stats.wins },
            totalLosses: { increment: stats.losses },
            totalUsage: { increment: stats.usage },
          },
        }),
      ),
    );

    // ── 4. Statistiche utente ────────────────────────────────────────────────
    await Promise.all([
      tx.user.update({
        where: { id: winnerId! },
        data: { totalWins: { increment: 1 } },
      }),
      tx.user.update({
        where: { id: loserId },
        data: { totalLosses: { increment: 1 } },
      }),
    ]);

    // ── 5. Verifica completamento torneo ─────────────────────────────────────
    await this.checkTournamentCompletion(tx, tournamentId);
  }

  /**
   * Verifica se tutti i match del torneo sono completati.
   * Se sì, marca il torneo come COMPLETED e aggiorna tournamentsWon del vincitore.
   */
  private async checkTournamentCompletion(tx: any, tournamentId: string) {
    const pendingMatches = await tx.match.count({
      where: {
        tournamentId,
        status: { not: MatchStatus.COMPLETED },
        isBye: false,
      },
    });

    if (pendingMatches === 0) {
      // Trova il vincitore del torneo (primo in classifica)
      const topStanding = await tx.tournamentStanding.findFirst({
        where: { tournamentId },
        orderBy: [{ points: 'desc' }, { wins: 'desc' }],
      });

      await tx.tournament.update({
        where: { id: tournamentId },
        data: { status: TournamentStatus.COMPLETED },
      });

      if (topStanding) {
        await tx.user.update({
          where: { id: topStanding.userId },
          data: { tournamentsWon: { increment: 1 } },
        });
      }

      // TODO: trigger badge/mission check qui (implementazione futura)
    }
  }

  // ─── Helpers privati ────────────────────────────────────────────────────────

  /**
   * Verifica che le combo usate nel round siano registrate per i rispettivi giocatori.
   */
  private validateCombos(match: any, dto: SubmitRoundDto) {
    const player1Registration = match.tournament.registrations.find(
      (r: any) => r.userId === match.player1Id,
    );
    const player2Registration = match.tournament.registrations.find(
      (r: any) => r.userId === match.player2Id,
    );

    const p1ComboIds = player1Registration?.selectedCombos.map((c: any) => c.comboId) ?? [];
    const p2ComboIds = player2Registration?.selectedCombos.map((c: any) => c.comboId) ?? [];

    if (!p1ComboIds.includes(dto.combo1Id)) {
      throw new BadRequestException(
        'La combo1 non è registrata per il player1 in questo torneo.',
      );
    }
    if (!p2ComboIds.includes(dto.combo2Id)) {
      throw new BadRequestException(
        'La combo2 non è registrata per il player2 in questo torneo.',
      );
    }
  }

  private accumulateComboStat(
    map: Map<string, { wins: number; losses: number; usage: number }>,
    id: string,
    won: boolean,
  ) {
    const current = map.get(id) ?? { wins: 0, losses: 0, usage: 0 };
    map.set(id, {
      wins: current.wins + (won ? 1 : 0),
      losses: current.losses + (!won ? 1 : 0),
      usage: current.usage + 1,
    });
  }
}
