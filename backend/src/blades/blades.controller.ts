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
import { BladesService } from './blades.service';
import { CreateBladeDto } from './dto/create-blade.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('blades')
@UseGuards(JwtAuthGuard)
export class BladesController {
  private readonly logger = new Logger(BladesController.name);

  constructor(private readonly bladesService: BladesService) {}

  /** Aggiunge una blade dal catalogo all'inventario */
  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateBladeDto) {
    return this.bladesService.create(user.sub, dto);
  }

  /** Tutte le blade dell'utente autenticato */
  @Get('my')
  async findMine(@CurrentUser() user: JwtPayload) {
    const data = await this.bladesService.findByOwner(user.sub);
    return { success: true, data, count: data.length };
  }

  /** Dettaglio blade */
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bladesService.findById(id);
  }

  /** Rimuove blade dall'inventario (solo proprietario) */
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.bladesService.remove(id, user.sub);
  }
}
