import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { StatsService } from './stats.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('stats')
@UseGuards(JwtAuthGuard)
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  /** Leaderboard globale degli utenti */
  @Get('leaderboard')
  getLeaderboard(@Query('limit') limit?: string) {
    return this.statsService.getLeaderboard(limit ? parseInt(limit) : 20);
  }

  /** Statistiche complete dell'utente autenticato */
  @Get('me')
  getMyStats(@CurrentUser() user: JwtPayload) {
    return this.statsService.getUserStats(user.sub);
  }

  /** Blade stats dell'utente autenticato */
  @Get('me/blades')
  getMyBladeStats(@CurrentUser() user: JwtPayload) {
    return this.statsService.getUserBladeStats(user.sub);
  }

  /** Aggregato blade stats per tipo (ATTACK, DEFENSE, ...) */
  @Get('me/blades/by-type')
  getMyBladeTypeStats(@CurrentUser() user: JwtPayload) {
    return this.statsService.getBladeTypeStats(user.sub);
  }

  /** Combo stats dell'utente autenticato con winrate */
  @Get('me/combos')
  getMyComboStats(@CurrentUser() user: JwtPayload) {
    return this.statsService.getUserComboStats(user.sub);
  }

  /** Storico tornei dell'utente autenticato */
  @Get('me/tournaments')
  getMyTournamentHistory(@CurrentUser() user: JwtPayload) {
    return this.statsService.getUserTournamentHistory(user.sub);
  }

  /** Statistiche pubbliche di un utente */
  @Get('users/:id')
  getUserStats(@Param('id') id: string) {
    return this.statsService.getUserStats(id);
  }

  /** Blade stats pubbliche di un utente */
  @Get('users/:id/blades')
  getUserBladeStats(@Param('id') id: string) {
    return this.statsService.getUserBladeStats(id);
  }

  /** Combo stats pubbliche di un utente */
  @Get('users/:id/combos')
  getUserComboStats(@Param('id') id: string) {
    return this.statsService.getUserComboStats(id);
  }
}
