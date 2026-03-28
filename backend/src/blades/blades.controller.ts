import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { BladesService } from './blades.service';
import { CreateBladeDto } from './dto/create-blade.dto';
import { UpdateBladeDto } from './dto/update-blade.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('blades')
@UseGuards(JwtAuthGuard)
export class BladesController {
  constructor(private readonly bladesService: BladesService) {}

  /** Crea blade nell'inventario dell'utente autenticato */
  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateBladeDto) {
    return this.bladesService.create(user.sub, dto);
  }

  /** Tutte le blade dell'utente autenticato */
  @Get('my')
  findMine(@CurrentUser() user: JwtPayload) {
    return this.bladesService.findByOwner(user.sub);
  }

  /** Dettaglio blade */
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bladesService.findById(id);
  }

  /** Aggiorna blade (solo proprietario) */
  @Patch(':id')
  update(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateBladeDto,
  ) {
    return this.bladesService.update(id, user.sub, dto);
  }

  /** Elimina blade (solo proprietario) */
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.bladesService.remove(id, user.sub);
  }
}
