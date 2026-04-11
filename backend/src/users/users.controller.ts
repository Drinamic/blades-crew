import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { UsersService } from './users.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /** Lista tutti gli utenti (solo admin) */
  @Get()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  findAll() {
    return this.usersService.findAll();
  }

  /**
   * Lista leggera utenti (id + username) per popolare select nel frontend.
   * Accessibile da SUPER_ADMIN per la selezione degli invitati ai tornei privati.
   * Query param opzionale: ?name=parziale
   */
  @Get('simple')
  @UseGuards(RolesGuard)
  @Roles(Role.SUPER_ADMIN)
  findSimple(@Query('name') name?: string) {
    return this.usersService.findSimple(name);
  }

  /** Profilo completo dell'utente autenticato */
  @Get('me')
  getMe(@CurrentUser() user: JwtPayload) {
    return this.usersService.findById(user.sub);
  }

  /** Aggiorna avatarUrl / fcmToken dell'utente autenticato */
  @Patch('me')
  updateMe(@CurrentUser() user: JwtPayload, @Body() dto: UpdateUserDto) {
    return this.usersService.updateSelf(user.sub, dto);
  }

  /** Profilo pubblico di qualsiasi utente */
  @Get(':id')
  getPublicProfile(@Param('id') id: string) {
    return this.usersService.getPublicProfile(id);
  }

  /** Cambia ruolo utente (solo SUPER_ADMIN) */
  @Patch(':id/role')
  @UseGuards(RolesGuard)
  @Roles(Role.SUPER_ADMIN)
  changeRole(
    @CurrentUser() requester: JwtPayload,
    @Param('id') targetId: string,
    @Body('role') newRole: Role,
  ) {
    return this.usersService.changeRole(requester.sub, targetId, newRole);
  }
}
