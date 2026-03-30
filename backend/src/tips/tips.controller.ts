import { Body, Controller, Delete, Get, Logger, Param, Post, UseGuards } from '@nestjs/common';
import { TipsService } from './tips.service';
import { CreateTipDto } from './dto/create-tip.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Controller('tips')
@UseGuards(JwtAuthGuard)
export class TipsController {
  private readonly logger = new Logger(TipsController.name);

  constructor(private readonly tipsService: TipsService) {}

  @Post()
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateTipDto) {
    return this.tipsService.create(user.sub, dto);
  }

  @Get('my')
  async findMine(@CurrentUser() user: JwtPayload) {
    const data = await this.tipsService.findByOwner(user.sub);
    return { success: true, data, count: data.length };
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.tipsService.findById(id);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.tipsService.remove(id, user.sub);
  }
}
