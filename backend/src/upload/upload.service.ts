import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  StorageService,
  MINIO_BUCKETS,
  ALLOWED_IMAGE_MIMES,
  UploadResult,
  PresignedPutResult,
} from '../storage/storage.service';
import type { PresignRequestDto } from './dto/presign-request.dto';

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  // ─── Avatar utente ────────────────────────────────────────────────────────

  async uploadAvatar(
    userId: string,
    buffer: Buffer,
    mimetype: string,
    filename: string,
  ): Promise<{ avatarUrl: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true },
    });
    if (!user) throw new NotFoundException('Utente non trovato.');

    if (user.avatarUrl) {
      await this.storage.deleteByUrl(user.avatarUrl).catch((err) =>
        this.logger.warn(`Eliminazione vecchio avatar fallita: ${err}`),
      );
    }

    const result = await this.storage.uploadBuffer(
      MINIO_BUCKETS.AVATARS,
      buffer,
      mimetype,
      filename,
    );

    await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: result.url },
    });

    return { avatarUrl: result.url };
  }

  async deleteAvatar(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true },
    });
    if (!user) throw new NotFoundException('Utente non trovato.');
    if (!user.avatarUrl) return;

    await this.storage.deleteByUrl(user.avatarUrl);
    await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: null },
    });
  }

  // ─── Immagine BladeCatalog (admin) ────────────────────────────────────────

  async uploadBladeCatalogImage(
    catalogId: string,
    buffer: Buffer,
    mimetype: string,
    filename: string,
  ): Promise<{ imageUrl: string }> {
    const entry = await this.prisma.bladeCatalog.findUnique({
      where: { id: catalogId },
    });
    if (!entry) throw new NotFoundException(`BladeCatalog ${catalogId} non trovato.`);

    const result = await this.storage.uploadBuffer(
      MINIO_BUCKETS.BLADES,
      buffer,
      mimetype,
      filename,
    );

    return { imageUrl: result.url };
  }

  // ─── Immagine RacketCatalog (admin) ───────────────────────────────────────

  async uploadRacketCatalogImage(
    catalogId: string,
    buffer: Buffer,
    mimetype: string,
    filename: string,
  ): Promise<{ imageUrl: string }> {
    const entry = await this.prisma.racketCatalog.findUnique({
      where: { id: catalogId },
    });
    if (!entry) throw new NotFoundException(`RacketCatalog ${catalogId} non trovato.`);

    const result = await this.storage.uploadBuffer(
      MINIO_BUCKETS.RACKETS,
      buffer,
      mimetype,
      filename,
    );

    return { imageUrl: result.url };
  }

  // ─── Immagine BitCatalog (admin) ──────────────────────────────────────────

  async uploadTipCatalogImage(
    catalogId: string,
    buffer: Buffer,
    mimetype: string,
    filename: string,
  ): Promise<{ imageUrl: string }> {
    const entry = await this.prisma.bitCatalog.findUnique({
      where: { id: catalogId },
    });
    if (!entry) throw new NotFoundException(`BitCatalog ${catalogId} non trovato.`);

    const result = await this.storage.uploadBuffer(
      MINIO_BUCKETS.TIPS,
      buffer,
      mimetype,
      filename,
    );

    return { imageUrl: result.url };
  }

  // ─── Immagine badge (admin) ───────────────────────────────────────────────

  async uploadBadgeImage(
    badgeId: string,
    buffer: Buffer,
    mimetype: string,
    filename: string,
  ): Promise<{ imageUrl: string }> {
    const badge = await this.prisma.badge.findUnique({
      where: { id: badgeId },
      select: { imageUrl: true },
    });
    if (!badge) throw new NotFoundException(`Badge ${badgeId} non trovato.`);

    if (badge.imageUrl) {
      await this.storage.deleteByUrl(badge.imageUrl).catch((err) =>
        this.logger.warn(`Eliminazione vecchia immagine badge fallita: ${err}`),
      );
    }

    const result = await this.storage.uploadBuffer(
      MINIO_BUCKETS.BADGES,
      buffer,
      mimetype,
      filename,
    );

    await this.prisma.badge.update({
      where: { id: badgeId },
      data: { imageUrl: result.url },
    });

    return { imageUrl: result.url };
  }

  // ─── Presigned PUT ────────────────────────────────────────────────────────

  async generatePresignedPut(
    dto: PresignRequestDto,
    userId: string,
    userRole: Role,
  ): Promise<PresignedPutResult> {
    if (!ALLOWED_IMAGE_MIMES.has(dto.contentType)) {
      throw new BadRequestException(
        `Tipo file non supportato: ${dto.contentType}. Consentiti: JPEG, PNG, WebP, GIF.`,
      );
    }

    if (
      dto.bucket === MINIO_BUCKETS.BADGES &&
      userRole !== Role.ADMIN &&
      userRole !== Role.SUPER_ADMIN
    ) {
      throw new ForbiddenException('Solo gli admin possono caricare immagini badge.');
    }

    const validBuckets = Object.values(MINIO_BUCKETS) as string[];
    if (!validBuckets.includes(dto.bucket)) {
      throw new BadRequestException(`Bucket non valido: ${dto.bucket}`);
    }

    return this.storage.generatePresignedPutUrl(dto.bucket, dto.filename);
  }

  // ─── Presigned GET ────────────────────────────────────────────────────────

  async generatePresignedGet(
    bucket: string,
    objectName: string,
  ): Promise<{ url: string; expiresIn: number }> {
    const validBuckets = Object.values(MINIO_BUCKETS) as string[];
    if (!validBuckets.includes(bucket)) {
      throw new BadRequestException(`Bucket non valido: ${bucket}`);
    }

    const url = await this.storage.getPresignedGetUrl(
      bucket as any,
      objectName,
      3600,
    );

    return { url, expiresIn: 3600 };
  }
}
