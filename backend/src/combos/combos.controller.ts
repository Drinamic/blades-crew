import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CombosService } from './combos.service';
import { CreateComboDto } from './dto/create-combo.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('combos')
@UseGuards(JwtAuthGuard)
export class CombosController {
  constructor(private readonly combosService: CombosService) {}

  /** Crea una nuova combo (immutabile dopo creazione) */
  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateComboDto) {
    return this.combosService.create(user.sub, dto);
  }

  /** Tutte le combo dell'utente autenticato */
  @Get('my')
  findMine(@CurrentUser() user: JwtPayload) {
    return this.combosService.findByOwner(user.sub);
  }

  /** Dettaglio combo */
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.combosService.findById(id);
  }

  /** Elimina combo (solo se non registrata in tornei) */
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.combosService.remove(id, user.sub);
  }
}
