import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBladeDto } from './dto/create-blade.dto';
import { UpdateBladeDto } from './dto/update-blade.dto';

@Injectable()
export class BladesService {
  constructor(private readonly prisma: PrismaService) {}

  /** Crea una nuova blade nel inventario dell'utente */
  async create(ownerId: string, dto: CreateBladeDto) {
    return this.prisma.blade.create({
      data: { ...dto, ownerId },
    });
  }

  /** Tutte le blade di un utente con statistiche */
  async findByOwner(ownerId: string) {
    return this.prisma.blade.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Dettaglio blade con combo che la usano */
  async findById(id: string) {
    const blade = await this.prisma.blade.findUnique({
      where: { id },
      include: {
        combos: {
          include: { racket: true, tip: true },
        },
      },
    });
    if (!blade) throw new NotFoundException(`Blade ${id} non trovata.`);
    return blade;
  }

  /** Aggiorna una blade (solo il proprietario) */
  async update(id: string, requesterId: string, dto: UpdateBladeDto) {
    const blade = await this.prisma.blade.findUnique({ where: { id } });
    if (!blade) throw new NotFoundException(`Blade ${id} non trovata.`);
    if (blade.ownerId !== requesterId) {
      throw new ForbiddenException('Non sei il proprietario di questa blade.');
    }
    return this.prisma.blade.update({ where: { id }, data: dto });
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
