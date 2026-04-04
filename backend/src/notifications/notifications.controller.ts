import { Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  /** GET /notifications — lista notifiche utente (più recenti prima) */
  @Get()
  async findMy(@CurrentUser() user: JwtPayload) {
    const data = await this.notificationsService.findMy(user.sub);
    return { success: true, data, count: data.length };
  }

  /** PATCH /notifications/read-all — segna tutte come lette */
  @Patch('read-all')
  async markAllRead(@CurrentUser() user: JwtPayload) {
    await this.notificationsService.markAllRead(user.sub);
    return { success: true };
  }

  /** PATCH /notifications/:id/read — segna una notifica come letta */
  @Patch(':id/read')
  async markRead(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
  ) {
    await this.notificationsService.markRead(user.sub, id);
    return { success: true };
  }
}
