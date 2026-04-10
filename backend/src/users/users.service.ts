import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Recupera un utente per ID con statistiche complete */
  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        avatarUrl: true,
        totalWins: true,
        totalLosses: true,
        tournamentsWon: true,
        badges: {
          include: { badge: true },
          orderBy: { unlockedAt: 'desc' },
        },
        createdAt: true,
      },
    });

    if (!user) throw new NotFoundException(`Utente ${id} non trovato.`);
    return user;
  }

  /** Profilo pubblico di un utente (statistiche e badge, no email) */
  async getPublicProfile(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        totalWins: true,
        totalLosses: true,
        tournamentsWon: true,
        badges: { include: { badge: true } },
      },
    });

    if (!user) throw new NotFoundException(`Utente ${id} non trovato.`);
    return user;
  }

  /** Aggiorna avatarUrl e/o fcmToken dell'utente autenticato */
  async updateSelf(id: string, dto: UpdateUserDto) {
    return this.prisma.user.update({
      where: { id },
      data: dto,
      select: {
        id: true,
        username: true,
        email: true,
        avatarUrl: true,
        fcmToken: true,
      },
    });
  }

  /**
   * Cambia il ruolo di un utente (solo SUPER_ADMIN).
   * Non può declassare un altro SUPER_ADMIN.
   */
  async changeRole(
    requesterId: string,
    targetUserId: string,
    newRole: Role,
  ) {
    const [requester, target] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: requesterId } }),
      this.prisma.user.findUnique({ where: { id: targetUserId } }),
    ]);

    if (!requester || requester.role !== Role.SUPER_ADMIN) {
      throw new ForbiddenException('Solo il SUPER_ADMIN può cambiare i ruoli.');
    }
    if (!target) throw new NotFoundException(`Utente ${targetUserId} non trovato.`);
    if (target.role === Role.SUPER_ADMIN) {
      throw new ForbiddenException('Non è possibile modificare il ruolo di un SUPER_ADMIN.');
    }

    return this.prisma.user.update({
      where: { id: targetUserId },
      data: { role: newRole },
      select: { id: true, username: true, role: true },
    });
  }

  /** Lista leggera utenti per select (id + username), opzionale filtro per nome */
  async findSimple(name?: string) {
    return this.prisma.user.findMany({
      where: name
        ? { username: { contains: name, mode: 'insensitive' } }
        : undefined,
      select: { id: true, username: true },
      orderBy: { username: 'asc' },
    });
  }

  /** Lista utenti (solo admin) */
  async findAll() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        totalWins: true,
        totalLosses: true,
        tournamentsWon: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
