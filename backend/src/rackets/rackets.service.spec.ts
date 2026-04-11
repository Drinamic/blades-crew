import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { RacketsService } from './rackets.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { racketFixture, racketCatalogFixture, IDS } from '../test/fixtures';

describe('RacketsService', () => {
  let service: RacketsService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RacketsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<RacketsService>(RacketsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('crea un racket dal catalogo e lo associa all\'utente', async () => {
      prisma.racketCatalog.findUnique.mockResolvedValue(racketCatalogFixture);
      prisma.racket.create.mockResolvedValue(racketFixture);

      const dto = { racketCatalogId: IDS.RACKET_CAT_1 };
      const result = await service.create(IDS.USER_1, dto);

      expect(prisma.racketCatalog.findUnique).toHaveBeenCalledWith({
        where: { id: IDS.RACKET_CAT_1 },
      });
      expect(prisma.racket.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            racketCatalog: { connect: { id: IDS.RACKET_CAT_1 } },
            owner: { connect: { id: IDS.USER_1 } },
          },
        }),
      );
      expect(result).toEqual(racketFixture);
    });

    it('lancia NotFoundException se il catalogo non esiste', async () => {
      prisma.racketCatalog.findUnique.mockResolvedValue(null);
      await expect(
        service.create(IDS.USER_1, { racketCatalogId: 'ghost-cat' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('findByOwner', () => {
    it('restituisce i racket di un utente ordinati per data', async () => {
      prisma.racket.findMany.mockResolvedValue([racketFixture]);

      const result = await service.findByOwner(IDS.USER_1);

      expect(prisma.racket.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ownerId: IDS.USER_1 },
          orderBy: { createdAt: 'desc' },
        }),
      );
      expect(result).toHaveLength(1);
    });
  });

  describe('findById', () => {
    it('restituisce il racket se trovato', async () => {
      prisma.racket.findUnique.mockResolvedValue(racketFixture);

      const result = await service.findById(IDS.RACKET_1);

      expect(result).toEqual(racketFixture);
    });

    it('lancia NotFoundException se non trovato', async () => {
      prisma.racket.findUnique.mockResolvedValue(null);

      await expect(service.findById('ghost')).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('elimina il racket se proprietario e nessuna combo', async () => {
      prisma.racket.findUnique.mockResolvedValue({ ...racketFixture, combos: [] });
      prisma.racket.delete.mockResolvedValue(racketFixture);

      const result = await service.remove(IDS.RACKET_1, IDS.USER_1);

      expect(prisma.racket.delete).toHaveBeenCalledWith({ where: { id: IDS.RACKET_1 } });
      expect(result).toEqual(racketFixture);
    });

    it('lancia NotFoundException se racket non esiste', async () => {
      prisma.racket.findUnique.mockResolvedValue(null);

      await expect(service.remove('ghost', IDS.USER_1)).rejects.toThrow(NotFoundException);
    });

    it('lancia ForbiddenException se non è il proprietario', async () => {
      prisma.racket.findUnique.mockResolvedValue({ ...racketFixture, combos: [], ownerId: IDS.USER_2 });

      await expect(service.remove(IDS.RACKET_1, IDS.USER_1)).rejects.toThrow(ForbiddenException);
    });

    it('lancia ForbiddenException se il racket è usato in combo', async () => {
      prisma.racket.findUnique.mockResolvedValue({
        ...racketFixture,
        combos: [{ id: 'combo-1' }],
      });

      await expect(service.remove(IDS.RACKET_1, IDS.USER_1)).rejects.toThrow(ForbiddenException);
    });
  });
});
