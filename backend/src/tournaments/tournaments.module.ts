import { Module } from '@nestjs/common';
import { TournamentsService } from './tournaments.service';
import { TournamentsController } from './tournaments.controller';
import { AuthModule } from '../auth/auth.module';
import { RoundsModule } from '../rounds/rounds.module';
import { GatewayModule } from '../gateway/gateway.module';

@Module({
  imports: [AuthModule, RoundsModule, GatewayModule],
  controllers: [TournamentsController],
  providers: [TournamentsService],
  exports: [TournamentsService],
})
export class TournamentsModule {}
