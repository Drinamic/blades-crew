import { Body, Controller, Delete, Get, Logger, Param, Post, UseGuards } from '@nestjs/common';
import { BitsService } from './bits.service';
import { CreateBitDto } from './dto/create-bit.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('bits')
@UseGuards(JwtAuthGuard)
export class BitsController {
  private readonly logger = new Logger(BitsController.name);

  constructor(private readonly bitsService: BitsService) {}

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateBitDto) {
    return this.bitsService.create(user.sub, dto);
  }

  @Get('my')
  async findMine(@CurrentUser() user: JwtPayload) {
    const data = await this.bitsService.findByOwner(user.sub);
    return { success: true, data, count: data.length };
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bitsService.findById(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.bitsService.remove(id, user.sub);
  }
}
