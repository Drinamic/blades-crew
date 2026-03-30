import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CatalogService } from './catalog.service';
import { CreateBladeCatalogDto } from './dto/create-blade-catalog.dto';
import { CreateRacketCatalogDto } from './dto/create-racket-catalog.dto';
import { CreateTipCatalogDto } from './dto/create-tip-catalog.dto';

@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  // ── BladeCatalog ────────────────────────────────────────────────────────────

  @Post('blades')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createBlade(@Body() dto: CreateBladeCatalogDto) {
    return this.catalogService.createBlade(dto);
  }

  @Get('blades')
  async findAllBlades() {
    const data = await this.catalogService.findAllBlades();
    return { success: true, data, count: data.length };
  }

  @Get('blades/:id')
  findOneBlade(@Param('id') id: string) {
    return this.catalogService.findOneBlade(id);
  }

  @Delete('blades/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  removeBlade(@Param('id') id: string) {
    return this.catalogService.removeBlade(id);
  }

  // ── RacketCatalog ───────────────────────────────────────────────────────────

  @Post('rackets')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createRacket(@Body() dto: CreateRacketCatalogDto) {
    return this.catalogService.createRacket(dto);
  }

  @Get('rackets')
  async findAllRackets() {
    const data = await this.catalogService.findAllRackets();
    return { success: true, data, count: data.length };
  }

  @Get('rackets/:id')
  findOneRacket(@Param('id') id: string) {
    return this.catalogService.findOneRacket(id);
  }

  @Delete('rackets/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  removeRacket(@Param('id') id: string) {
    return this.catalogService.removeRacket(id);
  }

  // ── TipCatalog ──────────────────────────────────────────────────────────────

  @Post('tips')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  createTip(@Body() dto: CreateTipCatalogDto) {
    return this.catalogService.createTip(dto);
  }

  @Get('tips')
  async findAllTips() {
    const data = await this.catalogService.findAllTips();
    return { success: true, data, count: data.length };
  }

  @Get('tips/:id')
  findOneTip(@Param('id') id: string) {
    return this.catalogService.findOneTip(id);
  }

  @Delete('tips/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  removeTip(@Param('id') id: string) {
    return this.catalogService.removeTip(id);
  }
}
