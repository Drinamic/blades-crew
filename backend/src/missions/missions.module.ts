import { Module, forwardRef } from '@nestjs/common';
import { MissionsService } from './missions.service';
import { MissionsController } from './missions.controller';
import { MissionEngineService } from './mission-engine.service';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [forwardRef(() => AuthModule), PrismaModule],
  controllers: [MissionsController],
  providers: [MissionsService, MissionEngineService],
  exports: [MissionsService, MissionEngineService],
})
export class MissionsModule {}
