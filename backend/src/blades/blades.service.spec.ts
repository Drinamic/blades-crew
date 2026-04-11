import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { BladesService } from './blades.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { bladeFixture, bladeCatalogFixture, IDS } from '../test/fixtures';

describe('BladesService', () => {
  let service: BladesService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BladesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<BladesService>(BladesService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── create ───────────────────────────────────────────────────────────────

  describe('create', () => {
    it('crea una blade dal catalogo e la associa all\'utente', async () => {
      prisma.bladeCatalog.findUnique.mockResolvedValue(bladeCatalogFixture);
      prisma.blade.create.mockResolvedValue(bladeFixture);

      const dto = { bladeCatalogId: IDS.BLADE_CAT_1 };
      const result = await service.create(IDS.USER_1, dto);

      expect(result).toEqual(bladeFixture);
      expect(prisma.bladeCatalog.findUnique).toHaveBeenCalledWith({
        where: { id: IDS.BLADE_CAT_1 },
      });
      expect(prisma.blade.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            bladeCatalog: { connect: { id: IDS.BLADE_CAT_1 } },
            owner: { connect: { id: IDS.USER_1 } },
          },
        }),
      );
    });

    it('lancia NotFoundException se il catalogo non esiste', async () => {
      prisma.bladeCatalog.findUnique.mockResolvedValue(null);
      await expect(
        service.create(IDS.USER_1, { bladeCatalogId: 'ghost-cat' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─── findByOwner ──────────────────────────────────────────────────────────

  describe('findByOwner', () => {
    it('restituisce solo le blade dell\'utente specificato', async () => {
      prisma.blade.findMany.mockResolvedValue([bladeFixture]);
      const result = await service.findByOwner(IDS.USER_1);
      expect(result).toHaveLength(1);
      expect(prisma.blade.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { ownerId: IDS.USER_1 } }),
      );
    });
  });

  // ─── findById ─────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('restituisce la blade con le combo associate', async () => {
      prisma.blade.findUnique.mockResolvedValue({ ...bladeFixture, combos: [] });
      const result = await service.findById(IDS.BLADE_1);
      expect(result.id).toBe(IDS.BLADE_1);
    });

    it('lancia NotFoundException se blade non trovata', async () => {
      prisma.blade.findUnique.mockResolvedValue(null);
      await expect(service.findById('ghost')).rejects.toThrow(NotFoundException);
    });
  });

  // ─── remove ───────────────────────────────────────────────────────────────

  describe('remove', () => {
    it('elimina la blade se il proprietario non ha combo', async () => {
      prisma.blade.findUnique.mockResolvedValue({ ...bladeFixture, combos: [] });
      prisma.blade.delete.mockResolvedValue(bladeFixture);

      await service.remove(IDS.BLADE_1, IDS.USER_1);
      expect(prisma.blade.delete).toHaveBeenCalledWith({ where: { id: IDS.BLADE_1 } });
    });

    it('lancia ForbiddenException se non proprietario', async () => {
      prisma.blade.findUnique.mockResolvedValue({ ...bladeFixture, combos: [] });
      await expect(service.remove(IDS.BLADE_1, IDS.USER_2)).rejects.toThrow(ForbiddenException);
    });

    it('lancia ForbiddenException se blade è in una combo', async () => {
      prisma.blade.findUnique.mockResolvedValue({
        ...bladeFixture,
        combos: [{ id: 'combo-1' }],
      });
      await expect(service.remove(IDS.BLADE_1, IDS.USER_1)).rejects.toThrow(ForbiddenException);
    });
  });
});
