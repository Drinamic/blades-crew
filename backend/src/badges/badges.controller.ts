import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { BadgesService } from './badges.service';
import { CreateBadgeDto } from './dto/create-badge.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('badges')
@UseGuards(JwtAuthGuard)
export class BadgesController {
  constructor(private readonly badgesService: BadgesService) {}

  /** Crea badge (solo admin) */
  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  create(@Body() dto: CreateBadgeDto) {
    return this.badgesService.create(dto);
  }

  /** Lista tutti i badge del sistema con indicazione se sbloccato dall'utente corrente */
  @Get()
  findAll(@CurrentUser() user: JwtPayload) {
    return this.badgesService.findAllWithUserStatus(user.sub);
  }

  /** Badge sbloccati dall'utente autenticato */
  @Get('my')
  findMine(@CurrentUser() user: JwtPayload) {
    return this.badgesService.findUserBadges(user.sub);
  }

  /** Badge sbloccati da un utente specifico (profilo pubblico) */
  @Get('user/:userId')
  findUserBadges(@Param('userId') userId: string) {
    return this.badgesService.findUserBadges(userId);
  }

  /** Dettaglio badge */
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.badgesService.findById(id);
  }
}
