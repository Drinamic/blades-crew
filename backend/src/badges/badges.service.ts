import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBadgeDto } from './dto/create-badge.dto';

@Injectable()
export class BadgesService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Admin: CRUD badge ────────────────────────────────────────────────────

  /** Crea un nuovo badge (solo admin) */
  async create(dto: CreateBadgeDto) {
    const existing = await this.prisma.badge.findFirst({
      where: { name: dto.name },
    });
    if (existing) {
      throw new ConflictException(`Badge con nome "${dto.name}" già esistente.`);
    }

    return this.prisma.badge.create({
      data: {
        name: dto.name,
        description: dto.description,
        imageUrl: dto.imageUrl,
        condition: dto.condition as object,
      },
    });
  }

  /** Lista tutti i badge disponibili nel sistema */
  async findAll() {
    return this.prisma.badge.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { users: true } } },
    });
  }

  /** Dettaglio badge */
  async findById(id: string) {
    const badge = await this.prisma.badge.findUnique({ where: { id } });
    if (!badge) throw new NotFoundException(`Badge ${id} non trovato.`);
    return badge;
  }

  // ─── User: badge sbloccati ────────────────────────────────────────────────

  /**
   * Badge sbloccati da un utente specifico.
   * Ordinati dalla conquista più recente.
   */
  async findUserBadges(userId: string) {
    return this.prisma.userBadge.findMany({
      where: { userId },
      include: { badge: true },
      orderBy: { unlockedAt: 'desc' },
    });
  }

  /**
   * Tutti i badge con flag "sbloccato" per l'utente specificato.
   * Usato per la vista "collezione badge" nel profilo.
   */
  async findAllWithUserStatus(userId: string) {
    const [allBadges, userBadges] = await Promise.all([
      this.prisma.badge.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.userBadge.findMany({
        where: { userId },
        select: { badgeId: true, unlockedAt: true },
      }),
    ]);

    const unlockedMap = new Map(
      userBadges.map((ub) => [ub.badgeId, ub.unlockedAt]),
    );

    return allBadges.map((badge) => ({
      ...badge,
      unlocked: unlockedMap.has(badge.id),
      unlockedAt: unlockedMap.get(badge.id) ?? null,
    }));
  }
}
