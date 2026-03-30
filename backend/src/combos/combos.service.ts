import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateComboDto } from './dto/create-combo.dto';

const COMBO_INCLUDE = {
  blade:  { include: { bladeCatalog:  true } },
  racket: { include: { racketCatalog: true } },
  tip:    { include: { tipCatalog:    true } },
} as const;

@Injectable()
export class CombosService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Crea una combo verificando che blade, racket e tip appartengano all'utente.
   * Le combo sono IMMUTABILI dopo la creazione.
   */
  async create(userId: string, dto: CreateComboDto) {
    // Verifica proprietà di blade, racket e tip
    const [blade, racket, tip] = await Promise.all([
      this.prisma.blade.findUnique({ where: { id: dto.bladeId } }),
      this.prisma.racket.findUnique({ where: { id: dto.racketId } }),
      this.prisma.tip.findUnique({ where: { id: dto.tipId } }),
    ]);

    if (!blade || blade.ownerId !== userId) {
      throw new BadRequestException('Blade non trovata o non di tua proprietà.');
    }
    if (!racket || racket.ownerId !== userId) {
      throw new BadRequestException('Racket non trovato o non di tua proprietà.');
    }
    if (!tip || tip.ownerId !== userId) {
      throw new BadRequestException('Tip non trovato o non di tua proprietà.');
    }

    return this.prisma.combo.create({
      data: {
        bladeId: dto.bladeId,
        racketId: dto.racketId,
        tipId: dto.tipId,
        userId,
      },
      include: COMBO_INCLUDE,
    });
  }

  /** Tutte le combo di un utente con statistiche */
  async findByOwner(userId: string) {
    return this.prisma.combo.findMany({
      where: { userId },
      include: COMBO_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Dettaglio combo con storico round */
  async findById(id: string) {
    const combo = await this.prisma.combo.findUnique({
      where: { id },
      include: {
        blade: true,
        racket: true,
        tip: true,
        user: { select: { id: true, username: true } },
      },
    });
    if (!combo) throw new NotFoundException(`Combo ${id} non trovata.`);
    return combo;
  }

  /**
   * Elimina una combo (solo il proprietario, solo se non usata in tornei).
   * Non è possibile eliminare combo già associate a iscrizioni torneo.
   */
  async remove(id: string, requesterId: string) {
    const combo = await this.prisma.combo.findUnique({
      where: { id },
      include: { registrationCombos: true },
    });
    if (!combo) throw new NotFoundException(`Combo ${id} non trovata.`);
    if (combo.userId !== requesterId) {
      throw new ForbiddenException('Non sei il proprietario di questa combo.');
    }
    if (combo.registrationCombos.length > 0) {
      throw new ForbiddenException(
        'Impossibile eliminare una combo registrata in un torneo.',
      );
    }
    return this.prisma.combo.delete({ where: { id } });
  }
}
