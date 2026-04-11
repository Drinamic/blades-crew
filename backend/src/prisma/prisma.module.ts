import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * PrismaModule è dichiarato @Global per rendere PrismaService
 * disponibile in tutti i moduli senza dover essere importato singolarmente.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
