import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { MissionsService } from './missions.service';
import { CreateMissionDto } from './dto/create-mission.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('missions')
@UseGuards(JwtAuthGuard)
export class MissionsController {
  constructor(private readonly missionsService: MissionsService) {}

  /** Crea missione (solo admin) */
  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateMissionDto) {
    return this.missionsService.create(dto);
  }

  /** Lista tutte le missioni attive */
  @Get()
  findAll() {
    return this.missionsService.findAll();
  }

  /** Missioni dell'utente autenticato con progresso (assegna se mancanti) */
  @Get('my')
  async findMine(@CurrentUser() user: JwtPayload) {
    await this.missionsService.assignMissionsToUser(user.sub);
    return this.missionsService.findUserMissions(user.sub);
  }

  /**
   * Rinnova le missioni scadute dell'utente autenticato.
   * Chiamato dal frontend all'accesso o al caricamento della pagina missioni.
   */
  @Post('my/renew')
  renewMissions(@CurrentUser() user: JwtPayload) {
    return this.missionsService.renewExpiredMissions(user.sub);
  }

  /**
   * Sblocca retroattivamente tutti gli avatar reward per missioni già completate.
   * Idempotente: sicuro da chiamare più volte.
   */
  @Post('my/claim-rewards')
  claimRewards(@CurrentUser() user: JwtPayload) {
    return this.missionsService.claimMyRewards(user.sub);
  }

  /** Attiva/disattiva missione (solo admin) */
  @Patch(':id/active')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  setActive(@Param('id') id: string, @Body('isActive') isActive: boolean) {
    return this.missionsService.setActive(id, isActive);
  }
}
