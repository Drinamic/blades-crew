import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

/**
 * NotificationsController — REST endpoint per le notifiche in-app.
 *
 * Attualmente il sistema usa solo Firebase Cloud Messaging (push).
 * Questo endpoint restituisce sempre una lista vuota sicura in attesa
 * dell'implementazione dello storage DB delle notifiche.
 */
@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  /** GET /notifications — lista notifiche utente */
  @Get()
  findMy() {
    return { success: true, data: [], count: 0 };
  }
}
