import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService, MINIO_BUCKETS } from '../storage/storage.service';
import { SelectAvatarDto } from './dto/select-avatar.dto';

// ─── Catalogo avatar disponibili nel bucket MinIO ────────────────────────────

/** Nomi file caricati nel bucket MinIO "avatars". */
export const AVATAR_FILENAMES: string[] = [
  'tsubasa-otori.jpg',
  'takao-aoki-1.jpg',
  'shu-Kurenai.jpg',
  'ray-kon-2.jpg',
  'ray-kon-1.jpg',
  'max-tate-1.jpg',
  'manab-saien-2.jpg',
  'manab-saien-1.jpg',
  'lain-valhalla.jpg',
  'kai-hiwatari-2.jpg',
  'kai-hiwatari-1.jpg',
  'driger-2.jpg',
  'driger-1.jpg',
  'dranzer.jpg',
  'dragoon.jpg',
  'daigo-kKurogami-1.jpg',
];

/** Avatar sbloccati di default per ogni nuovo utente (starter pack). */
export const STARTER_AVATARS: string[] = ['dragoon.jpg', 'dranzer.jpg', 'driger-1.jpg'];

// ─── Tipo risposta ────────────────────────────────────────────────────────────

export interface AvatarItem {
  id: string;
  avatarName: string;
  url: string;
  unlocked: boolean;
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
   * Gli avatar nello STARTER_AVATARS vengono sbloccati automaticamente.
   * Idempotente: usa upsert, sicuro da chiamare più volte.
   */
  async ensureUserAvatars(userId: string): Promise<void> {
    const now = new Date();

    await Promise.all(
      AVATAR_FILENAMES.map((avatarName) => {
        const isStarter = STARTER_AVATARS.includes(avatarName);
        return this.prisma.avatarCatalog.upsert({
          where: { userId_avatarName: { userId, avatarName } },
          create: {
            userId,
            avatarName,
            unlocked: isStarter,
            unlockedAt: isStarter ? now : null,
          },
          update: {},
        });
      }),
    );
  }

  // ─── GET: avatar sbloccati dell'utente ────────────────────────────────────

  /**
   * Restituisce tutti gli avatar sbloccati dell'utente con URL MinIO.
   * Se l'utente non ha ancora record, li crea (lazy-init).
   */
  async getMyAvatars(userId: string): Promise<AvatarItem[]> {
    await this.ensureUserAvatars(userId);

    const records = await this.prisma.avatarCatalog.findMany({
      where: { userId },
      // Sbloccati per primi (per unlockedAt asc), poi i bloccati
      orderBy: [{ unlocked: 'desc' }, { unlockedAt: 'asc' }, { avatarName: 'asc' }],
    });

    return records.map((r) => ({
      id: r.id,
      avatarName: r.avatarName,
      url: this.storage.buildPublicUrl(MINIO_BUCKETS.AVATARS, r.avatarName),
      unlocked: r.unlocked,
      unlockedAt: r.unlockedAt,
    }));
  }

  // ─── PATCH: seleziona avatar ──────────────────────────────────────────────

  /**
   * Imposta l'avatar dell'utente.
   * Valida che l'avatar sia sbloccato prima di aggiornare User.avatarUrl.
   * Ritorna il nuovo avatarUrl (URL MinIO completo).
   */
  async selectAvatar(
    userId: string,
    dto: SelectAvatarDto,
  ): Promise<{ avatarUrl: string }> {
    // Verifica che l'avatar esista nel catalogo e sia sbloccato
    const record = await this.prisma.avatarCatalog.findUnique({
      where: { userId_avatarName: { userId, avatarName: dto.avatarName } },
    });

    if (!record) {
      throw new NotFoundException(
        `Avatar "${dto.avatarName}" non trovato nel catalogo.`,
      );
    }

    if (!record.unlocked) {
      throw new ForbiddenException(
        `Avatar "${dto.avatarName}" non ancora sbloccato.`,
      );
    }

    const avatarUrl = this.storage.buildPublicUrl(
      MINIO_BUCKETS.AVATARS,
      dto.avatarName,
    );

    await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
    });

    return { avatarUrl };
  }

  // ─── Sblocca avatar (chiamato da missioni/eventi) ─────────────────────────

  /**
   * Sblocca un avatar specifico per un utente.
   * Usato dal sistema missioni o da eventi di gioco.
   * Crea il record se non esiste ancora.
   */
  async unlockAvatar(userId: string, avatarName: string): Promise<AvatarItem> {
    if (!AVATAR_FILENAMES.includes(avatarName)) {
      throw new NotFoundException(
        `Avatar "${avatarName}" non presente nel catalogo globale.`,
      );
    }

    const now = new Date();
    const record = await this.prisma.avatarCatalog.upsert({
      where: { userId_avatarName: { userId, avatarName } },
      create: { userId, avatarName, unlocked: true, unlockedAt: now },
      update: { unlocked: true, unlockedAt: now },
    });

    return {
      id: record.id,
      avatarName: record.avatarName,
      url: this.storage.buildPublicUrl(MINIO_BUCKETS.AVATARS, avatarName),
      unlocked: record.unlocked,
      unlockedAt: record.unlockedAt,
    };
  }
}
