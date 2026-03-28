import { Module } from '@nestjs/common';
import { RoundsService } from './rounds.service';
import { RoundsController } from './rounds.controller';
import { AuthModule } from '../auth/auth.module';

/**
 * RoundsModule gestisce l'unità base del gioco: il round.
 *
 * Route: /api/matches/:matchId/rounds
 *
 * Esporta RoundsService per essere usato da TournamentsModule
 * nella generazione dei bracket (Swiss, knockout da gironi).
 */
@Module({
  imports: [AuthModule],
  controllers: [RoundsController],
  providers: [RoundsService],
  exports: [RoundsService],
})
export class RoundsModule {}
