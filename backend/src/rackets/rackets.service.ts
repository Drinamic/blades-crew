import { Injectable, Logger, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRacketDto } from './dto/create-racket.dto';

const RACKET_SELECT = {
  id: true,
  racketCatalogId: true,
  racketCatalog: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class RacketsService {
  private readonly logger = new Logger(RacketsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(ownerId: string, dto: CreateRacketDto) {
    const catalog = await this.prisma.racketCatalog.findUnique({
      where: { id: dto.racketCatalogId },
    });
    if (!catalog) {
      throw new NotFoundException(`RacketCatalog ${dto.racketCatalogId} non trovato.`);
    }

    const existing = await this.prisma.racket.findFirst({
      where: { ownerId, racketCatalogId: dto.racketCatalogId },
    });
    if (existing) {
      throw new ConflictException(`Hai già aggiunto "${catalog.name}" al tuo inventario.`);
    }

    return this.prisma.racket.create({
      data: {
        racketCatalog: { connect: { id: dto.racketCatalogId } },
        owner: { connect: { id: ownerId } },
      },
      select: RACKET_SELECT,
    });
  }

  async findByOwner(ownerId: string) {
    try {
      return await this.prisma.racket.findMany({
        where: { ownerId },
        select: RACKET_SELECT,
        orderBy: { createdAt: 'desc' },
      });
    } catch (err) {
      this.logger.error(`findByOwner error for owner ${ownerId}: ${err}`);
      return [];
    }
  }

  async findById(id: string) {
    const racket = await this.prisma.racket.findUnique({
      where: { id },
      include: { racketCatalog: true },
    });
    if (!racket) throw new NotFoundException(`Racket ${id} non trovato.`);
    return racket;
  }

  async remove(id: string, requesterId: string) {
    const racket = await this.prisma.racket.findUnique({
      where: { id },
      include: { combos: true },
    });
    if (!racket) throw new NotFoundException(`Racket ${id} non trovato.`);
    if (racket.ownerId !== requesterId) {
      throw new ForbiddenException('Non sei il proprietario di questo racket.');
    }
    if (racket.combos.length > 0) {
      throw new ForbiddenException(
        'Impossibile eliminare un racket usato in una o più combo.',
      );
    }
    return this.prisma.racket.delete({ where: { id } });
  }
}
