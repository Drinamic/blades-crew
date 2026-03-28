import { Module } from '@nestjs/common';
import { MissionsService } from './missions.service';
import { MissionsController } from './missions.controller';
import { MissionEngineService } from './mission-engine.service';
import { AuthModule } from '../auth/auth.module';

/**
 * MissionsModule gestisce:
 * - CRUD missioni (solo admin)
 * - Progresso missioni per utente
 * - MissionEngineService: aggiornamento automatico progresso a fine match/torneo
 */
@Module({
  imports: [AuthModule],
  controllers: [MissionsController],
  providers: [MissionsService, MissionEngineService],
  exports: [MissionsService, MissionEngineService],
})
export class MissionsModule {}
