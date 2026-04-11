import { Module } from '@nestjs/common';
import { StatsService } from './stats.service';
import { StatsController } from './stats.controller';
import { AuthModule } from '../auth/auth.module';

/**
 * StatsModule espone statistiche avanzate in sola lettura.
 * Tutta la scrittura avviene in RoundsService (a fine match).
 */
@Module({
  imports: [AuthModule],
  controllers: [StatsController],
  providers: [StatsService],
  exports: [StatsService],
})
export class StatsModule {}
