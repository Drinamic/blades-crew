import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBladeDto } from './dto/create-blade.dto';

/** Select con catalogo incluso — risposta standard per tutti gli endpoint blade */
const BLADE_SELECT = {
  id: true,
  bladeCatalogId: true,
  bladeCatalog: true,
  totalWins: true,
  totalLosses: true,
  totalUsage: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class BladesService {
  private readonly logger = new Logger(BladesService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Aggiunge una blade dal catalogo all'inventario dell'utente */
  async create(ownerId: string, dto: CreateBladeDto) {
    const catalog = await this.prisma.bladeCatalog.findUnique({
      where: { id: dto.bladeCatalogId },
    });
    if (!catalog) {
      throw new NotFoundException(`BladeCatalog ${dto.bladeCatalogId} non trovato.`);
    }

    const existing = await this.prisma.blade.findFirst({
      where: { ownerId, bladeCatalogId: dto.bladeCatalogId },
    });
    if (existing) {
      throw new ConflictException(`Hai già aggiunto "${catalog.name}" al tuo inventario.`);
    }

    return this.prisma.blade.create({
      data: {
        bladeCatalog: { connect: { id: dto.bladeCatalogId } },
        owner: { connect: { id: ownerId } },
      },
      select: BLADE_SELECT,
    });
  }

  /** Tutte le blade dell'utente con dati catalogo */
  async findByOwner(ownerId: string) {
    try {
      return await this.prisma.blade.findMany({
        where: { ownerId },
        select: BLADE_SELECT,
        orderBy: { createdAt: 'desc' },
      });
    } catch (err) {
      this.logger.error(`findByOwner error for owner ${ownerId}: ${err}`);
      return [];
    }
  }

  /** Dettaglio blade con dati catalogo e combo */
  async findById(id: string) {
    const blade = await this.prisma.blade.findUnique({
      where: { id },
      include: {
        bladeCatalog: true,
        combos: {
          include: {
            racket: { include: { racketCatalog: true } },
            bit:    { include: { bitCatalog: true } },
          },
        },
      },
    });
    if (!blade) throw new NotFoundException(`Blade ${id} non trovata.`);
    return blade;
  }

  /** Elimina una blade (solo il proprietario, se non in combo attive) */
  async remove(id: string, requesterId: string) {
    const blade = await this.prisma.blade.findUnique({
      where: { id },
      include: { combos: true },
    });
    if (!blade) throw new NotFoundException(`Blade ${id} non trovata.`);
    if (blade.ownerId !== requesterId) {
      throw new ForbiddenException('Non sei il proprietario di questa blade.');
    }
    if (blade.combos.length > 0) {
      throw new ForbiddenException(
        'Impossibile eliminare una blade usata in una o più combo.',
      );
    }
    return this.prisma.blade.delete({ where: { id } });
  }
}
