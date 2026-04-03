import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { AvatarsService } from './avatars.service';
import { SelectAvatarDto } from './dto/select-avatar.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('avatars')
@UseGuards(JwtAuthGuard)
export class AvatarsController {
  constructor(private readonly avatarsService: AvatarsService) {}

  /** Avatar sbloccati dall'utente autenticato con URL MinIO */
  @Get('my')
  getMyAvatars(@CurrentUser() user: JwtPayload) {
    return this.avatarsService.getMyAvatars(user.sub);
  }

  /** Imposta l'avatar attivo dell'utente (deve essere sbloccato) */
  @Patch('select')
  selectAvatar(
    @CurrentUser() user: JwtPayload,
    @Body() dto: SelectAvatarDto,
  ) {
    return this.avatarsService.selectAvatar(user.sub, dto);
  }
}
