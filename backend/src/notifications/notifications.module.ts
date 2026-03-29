import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';

/**
 * NotificationsModule — provider globale per FCM push.
 *
 * Esporta NotificationsService in modo che possa essere iniettato
 * da RoundsModule, BadgesModule e altri moduli di dominio.
 */
@Module({
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
