import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { TipsService } from './tips.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { tipFixture, IDS } from '../test/fixtures';

describe('TipsService', () => {
  let service: TipsService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TipsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<TipsService>(TipsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('crea un tip con ownerId', async () => {
      prisma.tip.create.mockResolvedValue(tipFixture);

      const result = await service.create(IDS.USER_1, { name: 'Flat', description: null });

      expect(prisma.tip.create).toHaveBeenCalledWith({
        data: { name: 'Flat', description: null, ownerId: IDS.USER_1 },
      });
      expect(result).toEqual(tipFixture);
    });
  });

  describe('findByOwner', () => {
    it('restituisce i tip di un utente ordinati per data', async () => {
      prisma.tip.findMany.mockResolvedValue([tipFixture]);

      const result = await service.findByOwner(IDS.USER_1);

      expect(prisma.tip.findMany).toHaveBeenCalledWith({
        where: { ownerId: IDS.USER_1 },
        orderBy: { createdAt: 'desc' },
      });
      expect(result).toHaveLength(1);
    });
  });

  describe('findById', () => {
    it('restituisce il tip se trovato', async () => {
      prisma.tip.findUnique.mockResolvedValue(tipFixture);

      const result = await service.findById(IDS.TIP_1);

      expect(result).toEqual(tipFixture);
    });

    it('lancia NotFoundException se non trovato', async () => {
      prisma.tip.findUnique.mockResolvedValue(null);

      await expect(service.findById('ghost')).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('elimina il tip se proprietario e nessuna combo', async () => {
      prisma.tip.findUnique.mockResolvedValue({ ...tipFixture, combos: [] });
      prisma.tip.delete.mockResolvedValue(tipFixture);

      const result = await service.remove(IDS.TIP_1, IDS.USER_1);

      expect(prisma.tip.delete).toHaveBeenCalledWith({ where: { id: IDS.TIP_1 } });
      expect(result).toEqual(tipFixture);
    });

    it('lancia NotFoundException se tip non esiste', async () => {
      prisma.tip.findUnique.mockResolvedValue(null);

      await expect(service.remove('ghost', IDS.USER_1)).rejects.toThrow(NotFoundException);
    });

    it('lancia ForbiddenException se non è il proprietario', async () => {
      prisma.tip.findUnique.mockResolvedValue({ ...tipFixture, combos: [], ownerId: IDS.USER_2 });

      await expect(service.remove(IDS.TIP_1, IDS.USER_1)).rejects.toThrow(ForbiddenException);
    });

    it('lancia ForbiddenException se il tip è usato in combo', async () => {
      prisma.tip.findUnique.mockResolvedValue({
        ...tipFixture,
        combos: [{ id: 'combo-1' }],
      });

      await expect(service.remove(IDS.TIP_1, IDS.USER_1)).rejects.toThrow(ForbiddenException);
    });
  });
});
