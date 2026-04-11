import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MissionType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService, MINIO_BUCKETS } from '../storage/storage.service';
import { CreateMissionDto } from './dto/create-mission.dto';

const MISSION_ICONS: Record<string, string> = {
  matchesWon: '🏆',
  matchesPlayed: '⚔️',
  roundsPlayed: '🎮',
  roundsWon: '✅',
  anyFinish: '💥',
  allFinishTypes: '🌟',
  extremeFinish: '⚡',
  burstFinish: '💥',
  spinFinish: '🌀',
  overFinish: '🔓',
  perfectMatch: '💎',
  multiBurst: '🔥',
  tournamentParticipation: '🏟️',
  tournamentWin: '🥇',
  firstLogin: '👋',
  firstMatch: '🆕',
  dailyStreak: '📅',
};

@Injectable()
export class MissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  // ─── Admin: CRUD missioni ─────────────────────────────────────────────────

  async create(dto: CreateMissionDto) {
    return this.prisma.mission.create({
      data: {
        name: dto.name,
        description: dto.description,
        type: dto.type,
        condition: dto.condition as object,
        rewardAvatarId: dto.rewardAvatarId,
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
   * Ritorna un formato compatibile con il frontend (Mission interface).
   */
  async findUserMissions(userId: string) {
    const allMissions = await this.prisma.mission.findMany({
      where: { isActive: true },
      include: { rewardAvatar: true },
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
    const now = new Date();

    return allMissions.map((mission) => {
      const um = progressMap.get(mission.id);
      const condition = mission.condition as { type?: string; target?: number };
      const target = condition?.target ?? 1;
      const progress = um?.progress ?? 0;
      const completed = um?.completed ?? false;
      const expiresAt = um?.expiresAt ?? null;
      const expired = !completed && expiresAt !== null && expiresAt < now;

      let status: 'active' | 'completed' | 'expired' = 'active';
      if (completed) status = 'completed';
      else if (expired) status = 'expired';

      const rewardAvatarUrl = mission.rewardAvatar?.imageKey
        ? this.storage.buildPublicUrl(MINIO_BUCKETS.AVATARS, mission.rewardAvatar.imageKey)
        : null;

      return {
        id: mission.id,
        title: mission.name,
        description: mission.description,
        type: mission.type,
        icon: MISSION_ICONS[condition?.type ?? ''] ?? '🎯',
        targetValue: target,
        currentValue: progress,
        status,
        reward: mission.rewardAvatar?.name ?? null,
        rewardAvatarUrl,
        expiresAt: expiresAt?.toISOString() ?? null,
        completedAt: um?.completedAt?.toISOString() ?? null,
      };
    });
  }

  // ─── Claim retroattivo dei reward ────────────────────────────────────────

  /**
   * Sblocca retroattivamente tutti gli avatar reward per le missioni già completate.
   * Idempotente: usa upsert, sicuro da chiamare più volte.
   * Garantisce che il catalogo avatar dell'utente sia sempre allineato con lo stato delle missioni.
   */
  async claimMyRewards(userId: string): Promise<void> {
    const completed = await this.prisma.userMission.findMany({
      where: {
        userId,
        completed: true,
        mission: { rewardAvatarId: { not: null } },
      },
      select: {
        completedAt: true,
        mission: { select: { rewardAvatarId: true } },
      },
    });

    if (completed.length === 0) return;

    const now = new Date();
    await Promise.all(
      completed
        .filter((um) => um.mission.rewardAvatarId)
        .map((um) =>
          this.prisma.avatarCatalog.upsert({
            where: {
              userId_avatarId: { userId, avatarId: um.mission.rewardAvatarId! },
            },
            create: {
              userId,
              avatarId: um.mission.rewardAvatarId!,
              unlocked: true,
              unlockedAt: um.completedAt ?? now,
              equipped: false,
            },
            update: {
              unlocked: true,
              unlockedAt: um.completedAt ?? now,
            },
          }),
        ),
    );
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
