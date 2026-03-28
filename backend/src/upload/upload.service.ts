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

/**
 * UploadService — orchestratore degli upload immagine.
 *
 * Responsabilità:
 * - Verifica ownership/permessi prima di ogni upload
 * - Delega l'upload effettivo a StorageService
 * - Elimina il vecchio asset MinIO prima di caricare il nuovo (sostituzione atomica)
 * - Aggiorna il campo imageUrl / avatarUrl nel database via Prisma
 * - Genera presigned PUT URL per upload diretto client → MinIO
 *
 * Le funzioni "uploadXxx" sono chiamate dal controller multipart.
 * Le funzioni "presignXxx" restituiscono l'URL firmata senza toccare il DB
 * (il DB viene aggiornato separatamente via PATCH dell'entità).
 */
@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  // ─── Avatar utente ────────────────────────────────────────────────────────

  /**
   * Carica / sostituisce l'avatar dell'utente autenticato.
   * Elimina l'avatar precedente da MinIO prima di caricare il nuovo.
   *
   * @param userId - ID dell'utente autenticato (dal JWT)
   * @param buffer  - Buffer del file multipart
   * @param mimetype - MIME type dichiarato dal client
   * @param filename - Nome file originale
   * @returns URL pubblica del nuovo avatar
   */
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

    // Elimina il vecchio avatar se presente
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

  // ─── Immagine blade ───────────────────────────────────────────────────────

  /**
   * Carica / sostituisce l'immagine di una blade.
   * Solo il proprietario della blade può eseguire questa operazione.
   *
   * @param bladeId    - ID della blade
   * @param requesterId - ID dell'utente che effettua la richiesta (JWT)
   */
  async uploadBladeImage(
    bladeId: string,
    requesterId: string,
    buffer: Buffer,
    mimetype: string,
    filename: string,
  ): Promise<{ imageUrl: string }> {
    const blade = await this.prisma.blade.findUnique({
      where: { id: bladeId },
      select: { ownerId: true, imageUrl: true },
    });
    if (!blade) throw new NotFoundException(`Blade ${bladeId} non trovata.`);
    if (blade.ownerId !== requesterId) {
      throw new ForbiddenException('Non sei il proprietario di questa blade.');
    }

    if (blade.imageUrl) {
      await this.storage.deleteByUrl(blade.imageUrl).catch((err) =>
        this.logger.warn(`Eliminazione vecchia immagine blade fallita: ${err}`),
      );
    }

    const result = await this.storage.uploadBuffer(
      MINIO_BUCKETS.BLADES,
      buffer,
      mimetype,
      filename,
    );

    await this.prisma.blade.update({
      where: { id: bladeId },
      data: { imageUrl: result.url },
    });

    return { imageUrl: result.url };
  }

  // ─── Immagine racket ──────────────────────────────────────────────────────

  /**
   * Carica / sostituisce l'immagine di un racket.
   * Solo il proprietario può caricare immagini del proprio racket.
   */
  async uploadRacketImage(
    racketId: string,
    requesterId: string,
    buffer: Buffer,
    mimetype: string,
    filename: string,
  ): Promise<{ imageUrl: string }> {
    const racket = await this.prisma.racket.findUnique({
      where: { id: racketId },
      select: { ownerId: true, imageUrl: true },
    });
    if (!racket) throw new NotFoundException(`Racket ${racketId} non trovato.`);
    if (racket.ownerId !== requesterId) {
      throw new ForbiddenException('Non sei il proprietario di questo racket.');
    }

    if (racket.imageUrl) {
      await this.storage.deleteByUrl(racket.imageUrl).catch((err) =>
        this.logger.warn(`Eliminazione vecchia immagine racket fallita: ${err}`),
      );
    }

    const result = await this.storage.uploadBuffer(
      MINIO_BUCKETS.RACKETS,
      buffer,
      mimetype,
      filename,
    );

    await this.prisma.racket.update({
      where: { id: racketId },
      data: { imageUrl: result.url },
    });

    return { imageUrl: result.url };
  }

  // ─── Immagine tip ─────────────────────────────────────────────────────────

  /**
   * Carica / sostituisce l'immagine di un tip (bit).
   * Solo il proprietario può caricare immagini del proprio tip.
   */
  async uploadTipImage(
    tipId: string,
    requesterId: string,
    buffer: Buffer,
    mimetype: string,
    filename: string,
  ): Promise<{ imageUrl: string }> {
    const tip = await this.prisma.tip.findUnique({
      where: { id: tipId },
      select: { ownerId: true, imageUrl: true },
    });
    if (!tip) throw new NotFoundException(`Tip ${tipId} non trovato.`);
    if (tip.ownerId !== requesterId) {
      throw new ForbiddenException('Non sei il proprietario di questo tip.');
    }

    if (tip.imageUrl) {
      await this.storage.deleteByUrl(tip.imageUrl).catch((err) =>
        this.logger.warn(`Eliminazione vecchia immagine tip fallita: ${err}`),
      );
    }

    const result = await this.storage.uploadBuffer(
      MINIO_BUCKETS.TIPS,
      buffer,
      mimetype,
      filename,
    );

    await this.prisma.tip.update({
      where: { id: tipId },
      data: { imageUrl: result.url },
    });

    return { imageUrl: result.url };
  }

  // ─── Immagine badge (admin) ───────────────────────────────────────────────

  /**
   * Carica / sostituisce l'immagine di un badge.
   * Solo ADMIN e SUPER_ADMIN possono eseguire questa operazione.
   * La verifica del ruolo è applicata nel controller tramite guard.
   */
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

  // ─── Eliminazione immagine ────────────────────────────────────────────────

  /**
   * Elimina l'immagine di una blade e azzera il campo imageUrl nel DB.
   * Solo il proprietario può eliminare.
   */
  async deleteBladeImage(bladeId: string, requesterId: string): Promise<void> {
    const blade = await this.prisma.blade.findUnique({
      where: { id: bladeId },
      select: { ownerId: true, imageUrl: true },
    });
    if (!blade) throw new NotFoundException(`Blade ${bladeId} non trovata.`);
    if (blade.ownerId !== requesterId) {
      throw new ForbiddenException('Non sei il proprietario di questa blade.');
    }
    if (!blade.imageUrl) return;

    await this.storage.deleteByUrl(blade.imageUrl);
    await this.prisma.blade.update({
      where: { id: bladeId },
      data: { imageUrl: null },
    });
  }

  /**
   * Elimina l'avatar dell'utente e azzera il campo avatarUrl nel DB.
   */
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

  // ─── Presigned PUT (upload diretto client → MinIO) ────────────────────────

  /**
   * Genera una presigned PUT URL per un bucket consentito.
   *
   * Il flusso completo presigned:
   *   1. Frontend: POST /api/upload/presign { bucket, filename, contentType }
   *   2. Backend verifica permessi e restituisce { uploadUrl, publicUrl, objectName }
   *   3. Frontend: PUT uploadUrl (header Content-Type obbligatorio, body = file binario)
   *   4. Frontend: PATCH /api/blades/:id { imageUrl: publicUrl } per salvare nel DB
   *
   * @param dto - bucket, filename, contentType
   * @param userId - Utente autenticato (dal JWT)
   * @param userRole - Ruolo utente (alcuni bucket solo admin)
   */
  async generatePresignedPut(
    dto: PresignRequestDto,
    userId: string,
    userRole: Role,
  ): Promise<PresignedPutResult> {
    // Verifica che il MIME type sia consentito
    if (!ALLOWED_IMAGE_MIMES.has(dto.contentType)) {
      throw new BadRequestException(
        `Tipo file non supportato: ${dto.contentType}. Consentiti: JPEG, PNG, WebP, GIF.`,
      );
    }

    // Bucket BADGES riservato ad admin
    if (
      dto.bucket === MINIO_BUCKETS.BADGES &&
      userRole !== Role.ADMIN &&
      userRole !== Role.SUPER_ADMIN
    ) {
      throw new ForbiddenException('Solo gli admin possono caricare immagini badge.');
    }

    // Valida che il bucket esista
    const validBuckets = Object.values(MINIO_BUCKETS) as string[];
    if (!validBuckets.includes(dto.bucket)) {
      throw new BadRequestException(`Bucket non valido: ${dto.bucket}`);
    }

    return this.storage.generatePresignedPutUrl(dto.bucket, dto.filename);
  }

  // ─── Presigned GET (lettura temporanea) ──────────────────────────────────

  /**
   * Genera una presigned GET URL per accesso temporaneo a un oggetto.
   * Utile quando i bucket non sono pubblici.
   */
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
