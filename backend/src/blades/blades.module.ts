import { Module } from '@nestjs/common';
import { BladesService } from './blades.service';
import { BladesController } from './blades.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [BladesController],
  providers: [BladesService],
  exports: [BladesService],
})
export class BladesModule {}
