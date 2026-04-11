import { Body, Controller, Delete, Get, Logger, Param, Post, UseGuards } from '@nestjs/common';
import { RacketsService } from './rackets.service';
import { CreateRacketDto } from './dto/create-racket.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('rackets')
@UseGuards(JwtAuthGuard)
export class RacketsController {
  private readonly logger = new Logger(RacketsController.name);

  constructor(private readonly racketsService: RacketsService) {}

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateRacketDto) {
    return this.racketsService.create(user.sub, dto);
  }

  @Get('my')
  async findMine(@CurrentUser() user: JwtPayload) {
    const data = await this.racketsService.findByOwner(user.sub);
    return { success: true, data, count: data.length };
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.racketsService.findById(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.racketsService.remove(id, user.sub);
  }
}
