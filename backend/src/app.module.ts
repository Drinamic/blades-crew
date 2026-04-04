import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './storage/storage.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { BladesModule } from './blades/blades.module';
import { RacketsModule } from './rackets/rackets.module';
import { BitsModule } from './bits/bits.module';
import { CombosModule } from './combos/combos.module';
import { BadgesModule } from './badges/badges.module';
import { MissionsModule } from './missions/missions.module';
import { StatsModule } from './stats/stats.module';
import { GatewayModule } from './gateway/gateway.module';
import { UploadModule } from './upload/upload.module';
import { RoundsModule } from './rounds/rounds.module';
import { MatchesModule } from './matches/matches.module';
import { TournamentsModule } from './tournaments/tournaments.module';
import { NotificationsModule } from './notifications/notifications.module';
import { CatalogModule } from './catalog/catalog.module';
import { AvatarsModule } from './avatars/avatars.module';

@Module({
  imports: [
    // Configurazione globale da .env
    ConfigModule.forRoot({ isGlobal: true }),

    // Infrastruttura globale
    PrismaModule,
    StorageModule,
    NotificationsModule,

    // Autenticazione
    AuthModule,
    UsersModule,

    // Catalogo globale
    CatalogModule,

    // Inventario
    BladesModule,
    RacketsModule,
    BitsModule,
    CombosModule,

    // Gamification (Badge, Missioni e Avatar prima di Rounds per evitare dipendenze circolari)
    BadgesModule,
    MissionsModule,
    AvatarsModule,

    // Statistiche avanzate
    StatsModule,

    // WebSocket realtime (prima di Rounds/Tournaments che lo iniettano)
    GatewayModule,

    // Media upload
    UploadModule,

    // Core: tornei
    RoundsModule,
    MatchesModule,
    TournamentsModule,
  ],
})
export class AppModule {}
