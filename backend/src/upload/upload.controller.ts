import {
  Controller,
  Post,
  Delete,
  Get,
  Param,
  Query,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '@prisma/client';
import { memoryStorage } from 'multer';
import { UploadService } from './upload.service';
import { PresignRequestDto } from './dto/presign-request.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

/**
 * UploadController — API REST per upload immagini.
 * Route base: /api/upload
 *
 * Tutti gli endpoint richiedono autenticazione JWT.
 *
 * ─── Upload multipart (server-side) ─────────────────────────────────────────
 * POST /api/upload/avatar                  → avatar utente autenticato
 * POST /api/upload/blades/:id/image        → immagine blade (solo owner)
 * POST /api/upload/rackets/:id/image       → immagine racket (solo owner)
 * POST /api/upload/bits/:id/image          → immagine bit (solo owner)
 * POST /api/upload/badges/:id/image        → immagine badge (solo admin)
 *
 * DELETE /api/upload/avatar                → elimina avatar
 * DELETE /api/upload/blades/:id/image      → elimina immagine blade (solo owner)
 *
 * ─── Presigned URL (upload client-to-MinIO) ──────────────────────────────────
 * POST /api/upload/presign                 → genera presigned PUT URL
 * GET  /api/upload/presign-get             → genera presigned GET URL
 *
 * ─── Formato multipart ──────────────────────────────────────────────────────
 * Content-Type: multipart/form-data
 * Campo file: "file"
 * Limite: 8 MB — JPEG, PNG, WebP, GIF
 */
@Controller('upload')
@UseGuards(JwtAuthGuard)
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  // ─── Avatar ──────────────────────────────────────────────────────────────

  /**
   * POST /api/upload/avatar
   * Carica o sostituisce l'avatar dell'utente autenticato.
   * Campo multipart: "file"
   */
  @Post('avatar')
  @UseInterceptors(
    FileInterceptor('file', { storage: memoryStorage() }),
  )
  uploadAvatar(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: Express.Multer.File,
  ) {
    this.assertFile(file);
    return this.uploadService.uploadAvatar(
      user.sub,
      file.buffer,
      file.mimetype,
      file.originalname,
    );
  }

  /**
   * DELETE /api/upload/avatar
   * Elimina l'avatar dell'utente autenticato da MinIO e azzera il DB.
   */
  @Delete('avatar')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAvatar(@CurrentUser() user: JwtPayload) {
    return this.uploadService.deleteAvatar(user.sub);
  }

  // ─── Catalog images (admin) ───────────────────────────────────────────────

  @Post('catalog/blades/:id/image')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  uploadBladeCatalogImage(
    @Param('id') catalogId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    this.assertFile(file);
    return this.uploadService.uploadBladeCatalogImage(
      catalogId,
      file.buffer,
      file.mimetype,
      file.originalname,
    );
  }

  @Post('catalog/rackets/:id/image')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  uploadRacketCatalogImage(
    @Param('id') catalogId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    this.assertFile(file);
    return this.uploadService.uploadRacketCatalogImage(
      catalogId,
      file.buffer,
      file.mimetype,
      file.originalname,
    );
  }

  @Post('catalog/bits/:id/image')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  uploadBitCatalogImage(
    @Param('id') catalogId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    this.assertFile(file);
    return this.uploadService.uploadTipCatalogImage(
      catalogId,
      file.buffer,
      file.mimetype,
      file.originalname,
    );
  }

  // ─── Badge (admin) ────────────────────────────────────────────────────────

  /**
   * POST /api/upload/badges/:id/image
   * Carica o sostituisce l'immagine di un badge.
   * Solo ADMIN e SUPER_ADMIN possono eseguire questa operazione.
   * Campo multipart: "file"
   */
  @Post('badges/:id/image')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @UseInterceptors(
    FileInterceptor('file', { storage: memoryStorage() }),
  )
  uploadBadgeImage(
    @Param('id') badgeId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    this.assertFile(file);
    return this.uploadService.uploadBadgeImage(
      badgeId,
      file.buffer,
      file.mimetype,
      file.originalname,
    );
  }

  // ─── Presigned PUT ────────────────────────────────────────────────────────

  /**
   * POST /api/upload/presign
   * Genera una presigned PUT URL per upload diretto client → MinIO.
   *
   * Body: { bucket: string, filename: string, contentType: string }
   * Response: { uploadUrl, publicUrl, objectName, bucket, expiresIn }
   *
   * Il client deve poi fare:
   *   PUT uploadUrl
   *   Headers: { Content-Type: dto.contentType }
   *   Body: file binario
   *
   * Dopo l'upload riuscito, salvare publicUrl nel DB tramite PATCH dell'entità.
   */
  @Post('presign')
  generatePresignedPut(
    @Body() dto: PresignRequestDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.uploadService.generatePresignedPut(dto, user.sub, user.role);
  }

  // ─── Presigned GET ────────────────────────────────────────────────────────

  /**
   * GET /api/upload/presign-get?bucket=blades&objectName=uuid.jpg
   * Genera una presigned GET URL per accesso temporaneo a un oggetto (1 ora).
   */
  @Get('presign-get')
  generatePresignedGet(
    @Query('bucket') bucket: string,
    @Query('objectName') objectName: string,
  ) {
    if (!bucket || !objectName) {
      throw new BadRequestException('Parametri obbligatori: bucket, objectName.');
    }
    return this.uploadService.generatePresignedGet(bucket, objectName);
  }

  // ─── Helper privato ───────────────────────────────────────────────────────

  /** Verifica che il file sia stato effettivamente allegato alla richiesta */
  private assertFile(file: Express.Multer.File | undefined): void {
    if (!file) {
      throw new BadRequestException(
        'Nessun file allegato. Usa multipart/form-data con campo "file".',
      );
    }
  }
}
