import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './storage/storage.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { BladesModule } from './blades/blades.module';
import { RacketsModule } from './rackets/rackets.module';
import { TipsModule } from './tips/tips.module';
import { CombosModule } from './combos/combos.module';
import { RoundsModule } from './rounds/rounds.module';
import { MatchesModule } from './matches/matches.module';
import { TournamentsModule } from './tournaments/tournaments.module';

@Module({
  imports: [
    // Configurazione globale da .env (isGlobal → disponibile ovunque senza import)
    ConfigModule.forRoot({ isGlobal: true }),

    // Infrastruttura globale
    PrismaModule,   // @Global → PrismaService disponibile in tutti i moduli
    StorageModule,  // @Global → StorageService (MinIO) disponibile ovunque

    // Dominio: autenticazione e utenti
    AuthModule,
    UsersModule,

    // Dominio: inventario
    BladesModule,
    RacketsModule,
    TipsModule,
    CombosModule,

    // Dominio: tornei (ordine importante: RoundsModule prima di TournamentsModule)
    RoundsModule,
    MatchesModule,
    TournamentsModule,
  ],
})
export class AppModule {}
