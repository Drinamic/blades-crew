import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import type { JwtModuleOptions } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TournamentGateway } from './tournament.gateway';
import { GatewayService } from './gateway.service';
import { WsJwtAuthGuard } from './guards/ws-jwt-auth.guard';
import { PrismaModule } from '../prisma/prisma.module';

/**
 * GatewayModule — modulo WebSocket isolato.
 *
 * Esporta GatewayService così che RoundsModule e TournamentsModule
 * possano iniettarlo senza dipendenze circolari.
 *
 * Dipendenze:
 * - PrismaModule: per caricare dati freschi prima di ogni emissione
 * - JwtModule: per il guard WsJwtAuthGuard
 */
@Module({
  imports: [
    PrismaModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService): JwtModuleOptions => ({
        secret: config.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: (config.get<string>('JWT_EXPIRES_IN', '7d')) as import('jsonwebtoken').SignOptions['expiresIn'],
        },
      }),
    }),
  ],
  providers: [TournamentGateway, GatewayService, WsJwtAuthGuard],
  exports: [GatewayService],
})
export class GatewayModule {}
