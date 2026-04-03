import { Module } from '@nestjs/common';
import { AvatarsService } from './avatars.service';
import { AvatarsController } from './avatars.controller';
import { AuthModule } from '../auth/auth.module';

/**
 * AvatarsModule gestisce:
 * - Catalogo avatar per-utente (avatar_catalog)
 * - Selezione avatar attivo
 * - Sblocco avatar tramite missioni/eventi
 *
 * StorageService è @Global() → iniettabile senza import esplicito.
 * PrismaService è @Global() → iniettabile senza import esplicito.
 */
@Module({
  imports: [AuthModule],
  controllers: [AvatarsController],
  providers: [AvatarsService],
  exports: [AvatarsService],
})
export class AvatarsModule {}
