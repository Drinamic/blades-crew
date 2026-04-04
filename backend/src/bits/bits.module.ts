import { Module } from '@nestjs/common';
import { BitsService } from './bits.service';
import { BitsController } from './bits.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [BitsController],
  providers: [BitsService],
  exports: [BitsService],
})
export class BitsModule {}
