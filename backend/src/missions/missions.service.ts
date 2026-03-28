import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { MissionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMissionDto } from './dto/create-mission.dto';

@Injectable()
export class MissionsService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Admin: CRUD missioni ─────────────────────────────────────────────────

  async create(dto: CreateMissionDto) {
    return this.prisma.mission.create({
      data: {
        name: dto.name,
        description: dto.description,
        type: dto.type,
        condition: dto.condition as object,
        rewardBadgeId: dto.rewardBadgeId,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async findAll() {
    return this.prisma.mission.findMany({
      where: { isActive: true },
      include: { _count: { select: { userMissions: true } } },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
  }

  async findById(id: string) {
    const mission = await this.prisma.mission.findUnique({ where: { id } });
    if (!mission) throw new NotFoundException(`Missione ${id} non trovata.`);
    return mission;
  }

  async setActive(id: string, isActive: boolean) {
    const mission = await this.prisma.mission.findUnique({ where: { id } });
    if (!mission) throw new NotFoundException(`Missione ${id} non trovata.`);
    return this.prisma.mission.update({ where: { id }, data: { isActive } });
  }

  // ─── User: missioni attive con progresso ──────────────────────────────────

  /**
   * Missioni attive dell'utente con relativo progresso.
   * Include sia quelle assegnate che quelle non ancora iniziate.
   */
  async findUserMissions(userId: string) {
    const allMissions = await this.prisma.mission.findMany({
      where: { isActive: true },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });

    const userMissions = await this.prisma.userMission.findMany({
      where: { userId },
      select: {
        missionId: true,
        progress: true,
        completed: true,
        completedAt: true,
        expiresAt: true,
      },
    });

    const progressMap = new Map(userMissions.map((um) => [um.missionId, um]));

    return allMissions.map((mission) => {
      const um = progressMap.get(mission.id);
      return {
        ...mission,
        progress: um?.progress ?? 0,
        completed: um?.completed ?? false,
        completedAt: um?.completedAt ?? null,
        expiresAt: um?.expiresAt ?? null,
      };
    });
  }

  // ─── Assegnazione missioni ────────────────────────────────────────────────

  /**
   * Assegna tutte le missioni attive a un utente (usato alla registrazione
   * o al refresh giornaliero/settimanale).
   * Le missioni DAILY scadono a mezzanotte, WEEKLY alla fine della settimana.
   */
  async assignMissionsToUser(userId: string, type?: MissionType): Promise<void> {
    const missions = await this.prisma.mission.findMany({
      where: {
        isActive: true,
        ...(type ? { type } : {}),
      },
      select: { id: true, type: true },
    });

    const now = new Date();

    await this.prisma.userMission.createMany({
      data: missions.map((m) => ({
        userId,
        missionId: m.id,
        expiresAt: this.computeExpiry(m.type, now),
      })),
      skipDuplicates: true,
    });
  }

  /**
   * Rinnova le missioni scadute (DAILY/WEEKLY) per un utente.
   * Chiama questo all'accesso utente o tramite cron job.
   */
  async renewExpiredMissions(userId: string): Promise<void> {
    const now = new Date();

    // Elimina le missioni scadute (non quelle permanenti: expiresAt = null)
    await this.prisma.userMission.deleteMany({
      where: {
        userId,
        expiresAt: { lt: now },
      },
    });

    // Riassegna
    await this.assignMissionsToUser(userId);
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private computeExpiry(type: MissionType, now: Date): Date | null {
    switch (type) {
      case MissionType.DAILY: {
        const expiry = new Date(now);
        expiry.setUTCHours(23, 59, 59, 999);
        return expiry;
      }
      case MissionType.WEEKLY: {
        const expiry = new Date(now);
        const daysUntilSunday = (7 - expiry.getUTCDay()) % 7 || 7;
        expiry.setUTCDate(expiry.getUTCDate() + daysUntilSunday);
        expiry.setUTCHours(23, 59, 59, 999);
        return expiry;
      }
      case MissionType.TOURNAMENT:
        return null; // Nessuna scadenza per missioni torneo
    }
  }
}
