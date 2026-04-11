import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService, MINIO_BUCKETS } from '../storage/storage.service';
import { SelectAvatarDto } from './dto/select-avatar.dto';

// ─── Tipo risposta ────────────────────────────────────────────────────────────

export interface AvatarItem {
  id: string;
  avatarId: string;
  name: string;
  imageKey: string;
  /** URL pubblico MinIO completo */
  url: string;
  unlocked: boolean;
  equipped: boolean;
  unlockedAt: Date | null;
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class AvatarsService {
  private readonly logger = new Logger(AvatarsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  // ─── Assicura che l'utente abbia record per tutti gli avatar ─────────────

  /**
   * Lazy-init: crea i record avatar_catalog per un utente se mancanti.
   * Gli avatar con isStarter=true vengono sbloccati automaticamente.
   * Idempotente: usa createMany con skipDuplicates.
   */
  async ensureUserAvatars(userId: string): Promise<void> {
    const allAvatars = await this.prisma.avatar.findMany();
    const now = new Date();

    await this.prisma.avatarCatalog.createMany({
      data: allAvatars.map((avatar) => ({
        userId,
        avatarId: avatar.id,
        unlocked: avatar.isStarter,
        unlockedAt: avatar.isStarter ? now : null,
        equipped: false,
      })),
      skipDuplicates: true,
    });
  }

  // ─── GET: tutti gli avatar del catalogo per l'utente ─────────────────────

  /**
   * Restituisce tutti gli avatar (sbloccati e bloccati) con URL MinIO.
   * Se l'utente non ha ancora record, li crea (lazy-init).
   */
  async getMyAvatars(userId: string): Promise<AvatarItem[]> {
    await this.ensureUserAvatars(userId);

    const records = await this.prisma.avatarCatalog.findMany({
      where: { userId },
      include: { avatar: true },
      orderBy: [{ unlocked: 'desc' }, { unlockedAt: 'desc' }, { avatar: { name: 'asc' } }],
    });

    return records.map((r) => ({
      id: r.id,
      avatarId: r.avatarId,
      name: r.avatar.name,
      imageKey: r.avatar.imageKey,
      url: this.storage.buildPublicUrl(MINIO_BUCKETS.AVATARS, r.avatar.imageKey),
      unlocked: r.unlocked,
      equipped: r.equipped,
      unlockedAt: r.unlockedAt,
    }));
  }

  // ─── PATCH: seleziona avatar ──────────────────────────────────────────────

  /**
   * Imposta l'avatar equipaggiato dell'utente.
   * Valida che l'avatar sia sbloccato, poi imposta equipped=true su questo
   * e equipped=false su tutti gli altri. Aggiorna anche User.avatarUrl.
   */
  async selectAvatar(
    userId: string,
    dto: SelectAvatarDto,
  ): Promise<{ avatarUrl: string }> {
    const record = await this.prisma.avatarCatalog.findUnique({
      where: { userId_avatarId: { userId, avatarId: dto.avatarId } },
      include: { avatar: true },
    });

    if (!record) {
      throw new NotFoundException(
        `Avatar "${dto.avatarId}" non trovato nel catalogo.`,
      );
    }

    if (!record.unlocked) {
      throw new ForbiddenException(
        `Avatar "${record.avatar.name}" non ancora sbloccato.`,
      );
    }

    const avatarUrl = this.storage.buildPublicUrl(
      MINIO_BUCKETS.AVATARS,
      record.avatar.imageKey,
    );

    // Deseleziona tutti, poi seleziona il nuovo
    await this.prisma.avatarCatalog.updateMany({
      where: { userId, equipped: true },
      data: { equipped: false },
    });

    await this.prisma.avatarCatalog.update({
      where: { userId_avatarId: { userId, avatarId: dto.avatarId } },
      data: { equipped: true },
    });

    await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
    });

    return { avatarUrl };
  }

  // ─── Sblocca avatar (chiamato da missioni/eventi) ─────────────────────────

  /**
   * Sblocca un avatar specifico per un utente tramite avatarId.
   * Crea il record se non esiste ancora.
   */
  async unlockAvatar(userId: string, avatarId: string): Promise<AvatarItem> {
    const avatar = await this.prisma.avatar.findUnique({
      where: { id: avatarId },
    });

    if (!avatar) {
      throw new NotFoundException(
        `Avatar "${avatarId}" non presente nel catalogo globale.`,
      );
    }

    const now = new Date();
    const record = await this.prisma.avatarCatalog.upsert({
      where: { userId_avatarId: { userId, avatarId } },
      create: { userId, avatarId, unlocked: true, unlockedAt: now, equipped: false },
      update: { unlocked: true, unlockedAt: now },
      include: { avatar: true },
    });

    return {
      id: record.id,
      avatarId: record.avatarId,
      name: record.avatar.name,
      imageKey: record.avatar.imageKey,
      url: this.storage.buildPublicUrl(MINIO_BUCKETS.AVATARS, record.avatar.imageKey),
      unlocked: record.unlocked,
      equipped: record.equipped,
      unlockedAt: record.unlockedAt,
    };
  }
}
