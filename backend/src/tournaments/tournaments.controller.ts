import {
  Body,
  Controller,
  Delete,
  Get,
  Logger,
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
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('tournaments')
@UseGuards(JwtAuthGuard)
export class TournamentsController {
  private readonly logger = new Logger(TournamentsController.name);

  constructor(private readonly tournamentsService: TournamentsService) {}

  // ─── CRUD ──────────────────────────────────────────────────────────────────

  /** Crea torneo — solo admin */
  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateTournamentDto) {
    return this.tournamentsService.create(user.sub, dto);
  }

  /** Lista tornei con conteggio iscritti e match */
  @Get()
  async findAll() {
    const data = await this.tournamentsService.findAll();
    return { success: true, data, count: data.length };
  }

  /**
   * Iscrizioni dell'utente autenticato ai tornei.
   * NOTA: deve stare prima di GET :id per evitare che "registrations"
   * venga interpretato come un ID.
   */
  @Get('registrations')
  async getMyRegistrations(@CurrentUser() user: JwtPayload) {
    const data = await this.tournamentsService.findMyRegistrations(user.sub);
    return { success: true, data, count: data.length };
  }

  /** Dettaglio completo: iscritti, match, classifica */
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.tournamentsService.findById(id);
  }

  /** Classifica torneo (con dettaglio gironi se applicabile) */
  @Get(':id/standings')
  getStandings(@Param('id') id: string) {
    return this.tournamentsService.getStandings(id);
  }

  /** Match di un torneo — restituisce array vuoto se non ancora generati */
  @Get(':id/matches')
  getMatches(@Param('id') id: string) {
    return this.tournamentsService.getMatchesByTournament(id);
  }

  // ─── Iscrizione ────────────────────────────────────────────────────────────

  /**
   * Iscrizione al torneo: seleziona 1–3 combo bloccate per tutta la durata.
   * Solo se torneo in PENDING.
   */
  @Post(':id/register')
  register(
    @Param('id') tournamentId: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: RegisterTournamentDto,
  ) {
    return this.tournamentsService.register(tournamentId, user.sub, dto);
  }

  /** Annulla iscrizione — solo se torneo in PENDING */
  @Delete(':id/register')
  unregister(
    @Param('id') tournamentId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.tournamentsService.unregister(tournamentId, user.sub);
  }

  // ─── Admin: gestione ciclo di vita ─────────────────────────────────────────

  /**
   * Avvia il torneo: PENDING → ACTIVE.
   * Genera automaticamente la struttura match per il format scelto:
   * - ROUND_ROBIN: tutti i match in una volta
   * - SINGLE_ELIMINATION: primo turno bracket con BYE
   * - GROUPS_ELIMINATION: match di girone per ogni gruppo
   * - SWISS: primo turno Swiss (random)
   */
  @Post(':id/start')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  start(@Param('id') id: string) {
    return this.tournamentsService.startTournament(id);
  }

  /**
   * [GROUPS_ELIMINATION] Forza il passaggio manuale dalla fase gironi al knockout.
   * Normalmente avviene automaticamente al completamento dei gironi.
   */
  @Post(':id/advance/groups-to-knockout')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  forceGroupsToKnockout(@Param('id') id: string) {
    return this.tournamentsService.forceGroupsToKnockout(id);
  }

  /**
   * [SWISS] Genera manualmente il prossimo turno Swiss.
   * Normalmente avviene automaticamente al completamento del turno corrente.
   */
  @Post(':id/advance/swiss-round')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  forceNextSwissRound(@Param('id') id: string) {
    return this.tournamentsService.forceNextSwissRound(id);
  }

  /**
   * [SWISS] Genera manualmente il bracket top-cut dalla classifica Swiss.
   * Normalmente avviene automaticamente al completamento dell'ultimo turno Swiss.
   */
  @Post(':id/advance/swiss-top-cut')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  forceSwissTopCut(@Param('id') id: string) {
    return this.tournamentsService.forceSwissTopCut(id);
  }
}
