import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { RoundsService } from './rounds.service';
import { SubmitRoundDto } from './dto/submit-round.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

/**
 * Controller per i round.
 * Route annidata: /api/matches/:matchId/rounds
 *
 * - GET  /api/matches/:matchId/rounds        → lista round del match (tutti gli autenticati)
 * - POST /api/matches/:matchId/rounds        → inserisce round (solo admin)
 */
@Controller('matches/:matchId/rounds')
@UseGuards(JwtAuthGuard)
export class RoundsController {
  constructor(private readonly roundsService: RoundsService) {}

  /**
   * Lista tutti i round di un match, ordinati per numero.
   * Visibile a tutti gli utenti autenticati.
   */
  @Get()
  findByMatch(@Param('matchId') matchId: string) {
    return this.roundsService.findByMatch(matchId);
  }

  /**
   * Inserisce un round in un match aperto.
   * Solo ADMIN e SUPER_ADMIN possono inserire risultati.
   *
   * Esegue atomicamente:
   * 1. Validazione combo registrate
   * 2. Calcolo punti (SPIN=1, OVER=2, BURST=2, EXTREME=3)
   * 3. Aggiornamento score match
   * 4. Chiusura match se score >= 4 + aggiornamento statistiche
   * 5. Avanzamento fase torneo se necessario
   */
  @Post()
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  submitRound(
    @Param('matchId') matchId: string,
    @Body() dto: SubmitRoundDto,
  ) {
    return this.roundsService.submitRound(matchId, dto);
  }

  /**
   * Elimina l'ultimo round di un match e ripristina gli score.
   * Solo ADMIN e SUPER_ADMIN. Utile per correggere errori di inserimento.
   *
   * - Funziona solo sull'ultimo round (roundNumber massimo).
   * - Se il match era COMPLETED, lo riporta a IN_PROGRESS e storna le statistiche.
   * - Non applicabile a match BYE.
   */
  @Delete('last')
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  deleteLastRound(@Param('matchId') matchId: string) {
    return this.roundsService.deleteLastRound(matchId);
  }
}
