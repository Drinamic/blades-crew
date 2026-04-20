import { Injectable, Logger, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBitDto } from './dto/create-bit.dto';

const BIT_SELECT = {
  id: true,
  bitCatalogId: true,
  bitCatalog: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class BitsService {
  private readonly logger = new Logger(BitsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(ownerId: string, dto: CreateBitDto) {
    const catalog = await this.prisma.bitCatalog.findUnique({
      where: { id: dto.bitCatalogId },
    });
    if (!catalog) {
      throw new NotFoundException(`BitCatalog ${dto.bitCatalogId} non trovato.`);
    }

    const existing = await this.prisma.bit.findFirst({
      where: { ownerId, bitCatalogId: dto.bitCatalogId },
    });
    if (existing) {
      throw new ConflictException(`Hai già aggiunto "${catalog.name}" al tuo inventario.`);
    }

    return this.prisma.bit.create({
      data: {
        bitCatalog: { connect: { id: dto.bitCatalogId } },
        owner: { connect: { id: ownerId } },
      },
      select: BIT_SELECT,
    });
  }

  async findByOwner(ownerId: string) {
    try {
      return await this.prisma.bit.findMany({
        where: { ownerId },
        select: BIT_SELECT,
        orderBy: { createdAt: 'desc' },
      });
    } catch (err) {
      this.logger.error(`findByOwner error for owner ${ownerId}: ${err}`);
      return [];
    }
  }

  async findById(id: string) {
    const bit = await this.prisma.bit.findUnique({
      where: { id },
      include: { bitCatalog: true },
    });
    if (!bit) throw new NotFoundException(`Bit ${id} non trovato.`);
    return bit;
  }

  async remove(id: string, requesterId: string) {
    const bit = await this.prisma.bit.findUnique({
      where: { id },
      include: { combos: true },
    });
    if (!bit) throw new NotFoundException(`Bit ${id} non trovato.`);
    if (bit.ownerId !== requesterId) {
      throw new ForbiddenException('Non sei il proprietario di questo bit.');
    }
    if (bit.combos.length > 0) {
      throw new ForbiddenException(
        'Impossibile eliminare un bit usato in una o più combo.',
      );
    }
    return this.prisma.bit.delete({ where: { id } });
  }
}
