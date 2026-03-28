import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { CombosService } from './combos.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { bladeFixture, racketFixture, tipFixture, comboFixture, IDS } from '../test/fixtures';

describe('CombosService', () => {
  let service: CombosService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CombosService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<CombosService>(CombosService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── create ───────────────────────────────────────────────────────────────

  describe('create', () => {
    const dto = {
      bladeId: IDS.BLADE_1,
      racketId: IDS.RACKET_1,
      tipId: IDS.TIP_1,
    };

    it('crea combo se blade, racket e tip appartengono all\'utente', async () => {
      prisma.blade.findUnique.mockResolvedValue(bladeFixture);    // ownerId = USER_1
      prisma.racket.findUnique.mockResolvedValue(racketFixture);  // ownerId = USER_1
      prisma.tip.findUnique.mockResolvedValue(tipFixture);        // ownerId = USER_1
      prisma.combo.create.mockResolvedValue(comboFixture);

      const result = await service.create(IDS.USER_1, dto);

      expect(result.id).toBe(IDS.COMBO_1);
      expect(prisma.combo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ userId: IDS.USER_1 }),
        }),
      );
    });

    it('lancia BadRequestException se la blade appartiene ad altro utente', async () => {
      // blade.ownerId = USER_2 ≠ USER_1
      prisma.blade.findUnique.mockResolvedValue({ ...bladeFixture, ownerId: IDS.USER_2 });
      prisma.racket.findUnique.mockResolvedValue(racketFixture);
      prisma.tip.findUnique.mockResolvedValue(tipFixture);

      await expect(service.create(IDS.USER_1, dto)).rejects.toThrow(BadRequestException);
      expect(prisma.combo.create).not.toHaveBeenCalled();
    });

    it('lancia BadRequestException se il racket non esiste', async () => {
      prisma.blade.findUnique.mockResolvedValue(bladeFixture);
      prisma.racket.findUnique.mockResolvedValue(null);
      prisma.tip.findUnique.mockResolvedValue(tipFixture);

      await expect(service.create(IDS.USER_1, dto)).rejects.toThrow(BadRequestException);
    });

    it('lancia BadRequestException se il tip appartiene ad altro utente', async () => {
      prisma.blade.findUnique.mockResolvedValue(bladeFixture);
      prisma.racket.findUnique.mockResolvedValue(racketFixture);
      prisma.tip.findUnique.mockResolvedValue({ ...tipFixture, ownerId: IDS.USER_2 });

      await expect(service.create(IDS.USER_1, dto)).rejects.toThrow(BadRequestException);
    });
  });

  // ─── findByOwner ──────────────────────────────────────────────────────────

  describe('findByOwner', () => {
    it('restituisce le combo dell\'utente con blade/racket/tip', async () => {
      prisma.combo.findMany.mockResolvedValue([comboFixture]);
      const result = await service.findByOwner(IDS.USER_1);
      expect(result).toHaveLength(1);
      expect(result[0].id).toBe(IDS.COMBO_1);
    });
  });

  // ─── findById ─────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('restituisce combo con dettaglio componenti', async () => {
      prisma.combo.findUnique.mockResolvedValue(comboFixture);
      const result = await service.findById(IDS.COMBO_1);
      expect(result.blade).toBeDefined();
      expect(result.racket).toBeDefined();
      expect(result.tip).toBeDefined();
    });

    it('lancia NotFoundException se combo non trovata', async () => {
      prisma.combo.findUnique.mockResolvedValue(null);
      await expect(service.findById('ghost')).rejects.toThrow(NotFoundException);
    });
  });

  // ─── remove ───────────────────────────────────────────────────────────────

  describe('remove', () => {
    it('elimina combo se il proprietario non la usa in tornei', async () => {
      prisma.combo.findUnique.mockResolvedValue({
        ...comboFixture,
        userId: IDS.USER_1,
        registrationCombos: [],
      });
      prisma.combo.delete.mockResolvedValue(comboFixture);

      await service.remove(IDS.COMBO_1, IDS.USER_1);
      expect(prisma.combo.delete).toHaveBeenCalledWith({ where: { id: IDS.COMBO_1 } });
    });

    it('lancia ForbiddenException se non è il proprietario', async () => {
      prisma.combo.findUnique.mockResolvedValue({
        ...comboFixture,
        userId: IDS.USER_1,
        registrationCombos: [],
      });
      await expect(service.remove(IDS.COMBO_1, IDS.USER_2)).rejects.toThrow(ForbiddenException);
    });

    it('lancia ForbiddenException se combo è registrata in un torneo', async () => {
      prisma.combo.findUnique.mockResolvedValue({
        ...comboFixture,
        userId: IDS.USER_1,
        registrationCombos: [{ comboId: IDS.COMBO_1, registrationId: 'reg-1' }],
      });
      await expect(service.remove(IDS.COMBO_1, IDS.USER_1)).rejects.toThrow(ForbiddenException);
    });
  });
});
