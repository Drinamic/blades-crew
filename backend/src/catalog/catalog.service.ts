import { ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBladeCatalogDto } from './dto/create-blade-catalog.dto';
import { CreateRacketCatalogDto } from './dto/create-racket-catalog.dto';
import { CreateBitCatalogDto } from './dto/create-bit-catalog.dto';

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

  // ── BitCatalog ──────────────────────────────────────────────────────────────

  async createBit(dto: CreateBitCatalogDto) {
    const slug = toSlug(dto.name);
    const existing = await this.prisma.bitCatalog.findFirst({
      where: { OR: [{ name: dto.name }, { slug }] },
    });
    if (existing) throw new ConflictException(`BitCatalog "${dto.name}" già esistente.`);
    return this.prisma.bitCatalog.create({ data: { ...dto, slug } });
  }

  async findAllBits() {
    try {
      return await this.prisma.bitCatalog.findMany({ orderBy: { name: 'asc' } });
    } catch (err) {
      this.logger.error(`findAllBits error: ${err}`);
      return [];
    }
  }

  async findOneBit(id: string) {
    const entry = await this.prisma.bitCatalog.findUnique({ where: { id } });
    if (!entry) throw new NotFoundException(`BitCatalog ${id} non trovato.`);
    return entry;
  }

  async removeBit(id: string) {
    await this.findOneBit(id);
    return this.prisma.bitCatalog.delete({ where: { id } });
  }
}
