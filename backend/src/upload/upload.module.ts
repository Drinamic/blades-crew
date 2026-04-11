import { Module } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';
import { AuthModule } from '../auth/auth.module';

/**
 * UploadModule — gestione upload immagini per tutte le entità.
 *
 * Dipende da:
 * - StorageModule (globale): accesso MinIO già disponibile ovunque
 * - AuthModule: JWT guard + decoratori CurrentUser/Roles
 * - PrismaService (globale): già disponibile tramite PrismaModule globale
 *
 * Route: /api/upload/*
 */
@Module({
  imports: [AuthModule],
  controllers: [UploadController],
  providers: [UploadService],
  exports: [UploadService],
})
export class UploadModule {}
