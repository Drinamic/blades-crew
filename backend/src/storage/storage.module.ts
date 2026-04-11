import { Global, Module } from '@nestjs/common';
import { StorageService } from './storage.service';

/**
 * StorageModule è globale: StorageService disponibile in tutti i moduli.
 * Gestisce upload immagini su MinIO (blades, rackets, bits, avatars).
 */
@Global()
@Module({
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
