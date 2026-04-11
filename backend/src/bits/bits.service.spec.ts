import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { BitsService } from './bits.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { tipFixture, tipCatalogFixture, IDS } from '../test/fixtures';

describe('BitsService', () => {
  let service: BitsService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BitsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<BitsService>(BitsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('crea un bit dal catalogo e lo associa all\'utente', async () => {
      prisma.bitCatalog.findUnique.mockResolvedValue(tipCatalogFixture);
      prisma.bit.create.mockResolvedValue(tipFixture);

      const dto = { bitCatalogId: IDS.TIP_CAT_1 };
      const result = await service.create(IDS.USER_1, dto);

      expect(prisma.bitCatalog.findUnique).toHaveBeenCalledWith({
        where: { id: IDS.TIP_CAT_1 },
      });
      expect(prisma.bit.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            bitCatalog: { connect: { id: IDS.TIP_CAT_1 } },
            owner: { connect: { id: IDS.USER_1 } },
          },
        }),
      );
      expect(result).toEqual(tipFixture);
    });

    it('lancia NotFoundException se il catalogo non esiste', async () => {
      prisma.bitCatalog.findUnique.mockResolvedValue(null);
      await expect(
        service.create(IDS.USER_1, { bitCatalogId: 'ghost-cat' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByOwner', () => {
    it('restituisce i bit di un utente ordinati per data', async () => {
      prisma.bit.findMany.mockResolvedValue([tipFixture]);

      const result = await service.findByOwner(IDS.USER_1);

      expect(prisma.bit.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ownerId: IDS.USER_1 },
          orderBy: { createdAt: 'desc' },
        }),
      );
      expect(result).toHaveLength(1);
    });
  });

  describe('findById', () => {
    it('restituisce il bit se trovato', async () => {
      prisma.bit.findUnique.mockResolvedValue(tipFixture);

      const result = await service.findById(IDS.TIP_1);

      expect(result).toEqual(tipFixture);
    });

    it('lancia NotFoundException se non trovato', async () => {
      prisma.bit.findUnique.mockResolvedValue(null);

      await expect(service.findById('ghost')).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('elimina il bit se proprietario e nessuna combo', async () => {
      prisma.bit.findUnique.mockResolvedValue({ ...tipFixture, combos: [] });
      prisma.bit.delete.mockResolvedValue(tipFixture);

      const result = await service.remove(IDS.TIP_1, IDS.USER_1);

      expect(prisma.bit.delete).toHaveBeenCalledWith({ where: { id: IDS.TIP_1 } });
      expect(result).toEqual(tipFixture);
    });

    it('lancia NotFoundException se bit non esiste', async () => {
      prisma.bit.findUnique.mockResolvedValue(null);

      await expect(service.remove('ghost', IDS.USER_1)).rejects.toThrow(NotFoundException);
    });

    it('lancia ForbiddenException se non è il proprietario', async () => {
      prisma.bit.findUnique.mockResolvedValue({ ...tipFixture, combos: [], ownerId: IDS.USER_2 });

      await expect(service.remove(IDS.TIP_1, IDS.USER_1)).rejects.toThrow(ForbiddenException);
    });

    it('lancia ForbiddenException se il bit è usato in combo', async () => {
      prisma.bit.findUnique.mockResolvedValue({
        ...tipFixture,
        combos: [{ id: 'combo-1' }],
      });

      await expect(service.remove(IDS.TIP_1, IDS.USER_1)).rejects.toThrow(ForbiddenException);
    });
  });
});
