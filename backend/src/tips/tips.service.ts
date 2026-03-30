import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTipDto } from './dto/create-tip.dto';

const TIP_SELECT = {
  id: true,
  tipCatalogId: true,
  tipCatalog: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class TipsService {
  private readonly logger = new Logger(TipsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(ownerId: string, dto: CreateTipDto) {
    const catalog = await this.prisma.tipCatalog.findUnique({
      where: { id: dto.tipCatalogId },
    });
    if (!catalog) {
      throw new NotFoundException(`TipCatalog ${dto.tipCatalogId} non trovato.`);
    }
    return this.prisma.tip.create({
      data: {
        tipCatalog: { connect: { id: dto.tipCatalogId } },
        owner: { connect: { id: ownerId } },
      },
      select: TIP_SELECT,
    });
  }

  async findByOwner(ownerId: string) {
    try {
      return await this.prisma.tip.findMany({
        where: { ownerId },
        select: TIP_SELECT,
        orderBy: { createdAt: 'desc' },
      });
    } catch (err) {
      this.logger.error(`findByOwner error for owner ${ownerId}: ${err}`);
      return [];
    }
  }

  async findById(id: string) {
    const tip = await this.prisma.tip.findUnique({
      where: { id },
      include: { tipCatalog: true },
    });
    if (!tip) throw new NotFoundException(`Tip ${id} non trovato.`);
    return tip;
  }

  async remove(id: string, requesterId: string) {
    const tip = await this.prisma.tip.findUnique({
      where: { id },
      include: { combos: true },
    });
    if (!tip) throw new NotFoundException(`Tip ${id} non trovato.`);
    if (tip.ownerId !== requesterId) {
      throw new ForbiddenException('Non sei il proprietario di questo tip.');
    }
    if (tip.combos.length > 0) {
      throw new ForbiddenException(
        'Impossibile eliminare un tip usato in una o più combo.',
      );
    }
    return this.prisma.tip.delete({ where: { id } });
  }
}
