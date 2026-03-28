import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { MatchStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GatewayService } from '../gateway/gateway.service';
import { CreateMatchDto } from './dto/create-match.dto';

/**
 * MatchesService gestisce il ciclo di vita dei match.
 * La logica di inserimento round è separata in RoundsService.
 */
@Injectable()
export class MatchesService {
  private readonly logger = new Logger(MatchesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gatewayService: GatewayService,
  ) {}

  /**
   * Crea un match manualmente (admin) per bracket knockout generati a mano
   * o per correzioni alla struttura del torneo.
   */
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
        tournament: { select: { id: true, name: true, type: true } },
      },
    });
  }

  /** Dettaglio match con tutti i round */
  async findById(id: string) {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: {
        player1: { select: { id: true, username: true, avatarUrl: true } },
        player2: { select: { id: true, username: true, avatarUrl: true } },
        winner: { select: { id: true, username: true } },
        tournament: { select: { id: true, name: true, type: true } },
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

  /** Lista match di un torneo raggruppati per fase e girone */
  async findByTournament(tournamentId: string) {
    return this.prisma.match.findMany({
      where: { tournamentId },
      include: {
        player1: { select: { id: true, username: true } },
        player2: { select: { id: true, username: true } },
        winner: { select: { id: true, username: true } },
        _count: { select: { rounds: true } },
      },
      orderBy: [
        { roundNumber: 'asc' },
        { groupId: 'asc' },
        { createdAt: 'asc' },
      ],
    });
  }

  /** Lista match dell'utente con storico risultati */
  async findByUser(userId: string) {
    return this.prisma.match.findMany({
      where: {
        OR: [{ player1Id: userId }, { player2Id: userId }],
        isBye: false,
      },
      include: {
        player1: { select: { id: true, username: true } },
        player2: { select: { id: true, username: true } },
        winner: { select: { id: true, username: true } },
        tournament: { select: { id: true, name: true, type: true } },
        _count: { select: { rounds: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Apre un match in stato PENDING → IN_PROGRESS (admin).
   * Opzionale: il match passa automaticamente a IN_PROGRESS al primo round.
   */
  async openMatch(id: string) {
    const match = await this.prisma.match.findUnique({ where: { id } });
    if (!match) throw new NotFoundException(`Match ${id} non trovato.`);
    if (match.status !== MatchStatus.PENDING) {
      throw new BadRequestException('Il match non è in stato PENDING.');
    }
    const updated = await this.prisma.match.update({
      where: { id },
      data: { status: MatchStatus.IN_PROGRESS },
    });

    // Notifica WebSocket: match aperto
    this.gatewayService
      .emitMatchOpened(updated.tournamentId, updated.id)
      .catch((err) =>
        this.logger.warn(`WS emitMatchOpened fallito per match ${id}: ${err}`),
      );

    return updated;
  }
}
