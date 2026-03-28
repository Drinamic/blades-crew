import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { RacketsService } from './rackets.service';
import { CreateRacketDto } from './dto/create-racket.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('rackets')
@UseGuards(JwtAuthGuard)
export class RacketsController {
  constructor(private readonly racketsService: RacketsService) {}

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateRacketDto) {
    return this.racketsService.create(user.sub, dto);
  }

  @Get('my')
  findMine(@CurrentUser() user: JwtPayload) {
    return this.racketsService.findByOwner(user.sub);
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
