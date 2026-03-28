import { Module } from '@nestjs/common';
import { BadgesService } from './badges.service';
import { BadgesController } from './badges.controller';
import { BadgeEngineService } from './badge-engine.service';
import { AuthModule } from '../auth/auth.module';

/**
 * BadgesModule gestisce:
 * - CRUD badge (solo admin)
 * - Visualizzazione badge sbloccati per utente
 * - BadgeEngineService: motore di sblocco badge dopo match/torneo
 */
@Module({
  imports: [AuthModule],
  controllers: [BadgesController],
  providers: [BadgesService, BadgeEngineService],
  exports: [BadgesService, BadgeEngineService],
})
export class BadgesModule {}
