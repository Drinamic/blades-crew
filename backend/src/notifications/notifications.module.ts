import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { NotificationsController } from './notifications.controller';
import { AuthModule } from '../auth/auth.module';

/**
 * NotificationsModule — provider globale per FCM push + endpoint REST.
 *
 * Esporta NotificationsService in modo che possa essere iniettato
 * da RoundsModule, BadgesModule e altri moduli di dominio.
 */
@Module({
  imports: [AuthModule],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
