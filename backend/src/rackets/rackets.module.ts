import { Module } from '@nestjs/common';
import { RacketsService } from './rackets.service';
import { RacketsController } from './rackets.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [RacketsController],
  providers: [RacketsService],
  exports: [RacketsService],
})
export class RacketsModule {}
