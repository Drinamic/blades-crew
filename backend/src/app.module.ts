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
import { TournamentsModule } from './tournaments/tournaments.module';
import { MatchesModule } from './matches/matches.module';

@Module({
  imports: [
    // Configurazione globale da .env
    ConfigModule.forRoot({ isGlobal: true }),

    // Database e storage globali
    PrismaModule,
    StorageModule,

    // Dominio applicativo
    AuthModule,
    UsersModule,
    BladesModule,
    RacketsModule,
    TipsModule,
    CombosModule,
    TournamentsModule,
    MatchesModule,
  ],
})
export class AppModule {}
