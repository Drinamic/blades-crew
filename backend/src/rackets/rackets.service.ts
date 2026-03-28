import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRacketDto } from './dto/create-racket.dto';

@Injectable()
export class RacketsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(ownerId: string, dto: CreateRacketDto) {
    return this.prisma.racket.create({ data: { ...dto, ownerId } });
  }

  async findByOwner(ownerId: string) {
    return this.prisma.racket.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string) {
    const racket = await this.prisma.racket.findUnique({ where: { id } });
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
