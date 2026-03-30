import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBladeCatalogDto } from './dto/create-blade-catalog.dto';
import { CreateRacketCatalogDto } from './dto/create-racket-catalog.dto';
import { CreateTipCatalogDto } from './dto/create-tip-catalog.dto';

function toSlug(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ── BladeCatalog ────────────────────────────────────────────────────────────

  async createBlade(dto: CreateBladeCatalogDto) {
    const slug = toSlug(dto.name);
    const existing = await this.prisma.bladeCatalog.findFirst({
      where: { OR: [{ name: dto.name }, { slug }] },
    });
    if (existing) throw new ConflictException(`BladeCatalog "${dto.name}" già esistente.`);
    return this.prisma.bladeCatalog.create({ data: { ...dto, slug } });
  }

  async findAllBlades() {
    try {
      return await this.prisma.bladeCatalog.findMany({ orderBy: { name: 'asc' } });
    } catch (err) {
      this.logger.error(`findAllBlades error: ${err}`);
      return [];
    }
  }

  async findOneBlade(id: string) {
    const entry = await this.prisma.bladeCatalog.findUnique({ where: { id } });
    if (!entry) throw new NotFoundException(`BladeCatalog ${id} non trovato.`);
    return entry;
  }

  async removeBlade(id: string) {
    await this.findOneBlade(id);
    return this.prisma.bladeCatalog.delete({ where: { id } });
  }

  // ── RacketCatalog ───────────────────────────────────────────────────────────

  async createRacket(dto: CreateRacketCatalogDto) {
    const slug = toSlug(dto.name);
    const existing = await this.prisma.racketCatalog.findFirst({
      where: { OR: [{ name: dto.name }, { slug }] },
    });
    if (existing) throw new ConflictException(`RacketCatalog "${dto.name}" già esistente.`);
    return this.prisma.racketCatalog.create({ data: { ...dto, slug } });
  }

  async findAllRackets() {
    try {
      return await this.prisma.racketCatalog.findMany({ orderBy: { name: 'asc' } });
    } catch (err) {
      this.logger.error(`findAllRackets error: ${err}`);
      return [];
    }
  }

  async findOneRacket(id: string) {
    const entry = await this.prisma.racketCatalog.findUnique({ where: { id } });
    if (!entry) throw new NotFoundException(`RacketCatalog ${id} non trovato.`);
    return entry;
  }

  async removeRacket(id: string) {
    await this.findOneRacket(id);
    return this.prisma.racketCatalog.delete({ where: { id } });
  }

  // ── TipCatalog ──────────────────────────────────────────────────────────────

  async createTip(dto: CreateTipCatalogDto) {
    const slug = toSlug(dto.name);
    const existing = await this.prisma.tipCatalog.findFirst({
      where: { OR: [{ name: dto.name }, { slug }] },
    });
    if (existing) throw new ConflictException(`TipCatalog "${dto.name}" già esistente.`);
    return this.prisma.tipCatalog.create({ data: { ...dto, slug } });
  }

  async findAllTips() {
    try {
      return await this.prisma.tipCatalog.findMany({ orderBy: { name: 'asc' } });
    } catch (err) {
      this.logger.error(`findAllTips error: ${err}`);
      return [];
    }
  }

  async findOneTip(id: string) {
    const entry = await this.prisma.tipCatalog.findUnique({ where: { id } });
    if (!entry) throw new NotFoundException(`TipCatalog ${id} non trovato.`);
    return entry;
  }

  async removeTip(id: string) {
    await this.findOneTip(id);
    return this.prisma.tipCatalog.delete({ where: { id } });
  }
}
