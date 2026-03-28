import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { TournamentsService } from './tournaments.service';
import { CreateTournamentDto } from './dto/create-tournament.dto';
import { RegisterTournamentDto } from './dto/register-tournament.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('tournaments')
@UseGuards(JwtAuthGuard)
export class TournamentsController {
  constructor(private readonly tournamentsService: TournamentsService) {}

  /** Crea torneo (solo admin) */
  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateTournamentDto) {
    return this.tournamentsService.create(user.sub, dto);
  }

  /** Lista tutti i tornei */
  @Get()
  findAll() {
    return this.tournamentsService.findAll();
  }

  /** Dettaglio torneo con iscritti, match e classifica */
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.tournamentsService.findById(id);
  }

  /** Iscrizione al torneo con selezione combo */
  @Post(':id/register')
  register(
    @Param('id') tournamentId: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: RegisterTournamentDto,
  ) {
    return this.tournamentsService.register(tournamentId, user.sub, dto);
  }

  /** Annulla iscrizione (solo se torneo in PENDING) */
  @Delete(':id/register')
  unregister(
    @Param('id') tournamentId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.tournamentsService.unregister(tournamentId, user.sub);
  }

  /** Avvia il torneo e genera il bracket (solo admin) */
  @Post(':id/start')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  start(@Param('id') id: string) {
    return this.tournamentsService.startTournament(id);
  }
}
