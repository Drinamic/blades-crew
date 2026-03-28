import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { MatchesService } from './matches.service';
import { SubmitRoundDto } from './dto/submit-round.dto';
import { CreateMatchDto } from './dto/create-match.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('matches')
@UseGuards(JwtAuthGuard)
export class MatchesController {
  constructor(private readonly matchesService: MatchesService) {}

  /** Crea match manualmente (solo admin — per fase knockout) */
  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createMatch(@Body() dto: CreateMatchDto) {
    return this.matchesService.createMatch(dto);
  }

  /** Dettaglio match con tutti i round */
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.matchesService.findById(id);
  }

  /** Lista match di un torneo */
  @Get('tournament/:tournamentId')
  findByTournament(@Param('tournamentId') tournamentId: string) {
    return this.matchesService.findByTournament(tournamentId);
  }

  /**
   * Sottomette un round a un match (solo admin).
   * Calcola punti, aggiorna score, chiude il match se raggiunge 4 punti
   * e aggiorna tutte le statistiche (classifica, combo, blade, utente).
   */
  @Post(':id/rounds')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  submitRound(@Param('id') matchId: string, @Body() dto: SubmitRoundDto) {
    return this.matchesService.submitRound(matchId, dto);
  }
}
