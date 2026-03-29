import { Module } from '@nestjs/common';
import { RoundsService } from './rounds.service';
import { RoundsController } from './rounds.controller';
import { AuthModule } from '../auth/auth.module';
import { BadgesModule } from '../badges/badges.module';
import { MissionsModule } from '../missions/missions.module';
import { GatewayModule } from '../gateway/gateway.module';
import { NotificationsModule } from '../notifications/notifications.module';

/**
 * RoundsModule gestisce l'unità base del gioco: il round.
 *
 * Route: /api/matches/:matchId/rounds
 *
 * Dopo ogni match concluso, RoundsService:
 * - Aggiorna statistiche (standings, combo, blade, utente, winStreak)
 * - Chiama BadgeEngineService per sblocco badge
 * - Chiama MissionEngineService per aggiornamento progresso missioni
 */
@Module({
  imports: [AuthModule, BadgesModule, MissionsModule, GatewayModule, NotificationsModule],
  controllers: [RoundsController],
  providers: [RoundsService],
  exports: [RoundsService],
})
export class RoundsModule {}
