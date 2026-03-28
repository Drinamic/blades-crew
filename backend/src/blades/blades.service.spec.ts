import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { BladesService } from './blades.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { bladeFixture, IDS } from '../test/fixtures';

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
    it('crea una blade e la associa all\'utente', async () => {
      prisma.blade.create.mockResolvedValue(bladeFixture);

      const dto = {
        name: 'Dran Sword',
        type: 'ATTACK' as any,
        description: 'Blade di attacco',
        weight: 32.5,
        balance: 7,
        stamina: 5,
        power: 9,
        burst: 6,
      };

      const result = await service.create(IDS.USER_1, dto);

      expect(result).toEqual(bladeFixture);
      expect(prisma.blade.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ ownerId: IDS.USER_1 }),
        }),
      );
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

  // ─── update ───────────────────────────────────────────────────────────────

  describe('update', () => {
    it('aggiorna la blade se l\'utente è il proprietario', async () => {
      prisma.blade.findUnique.mockResolvedValue(bladeFixture);
      prisma.blade.update.mockResolvedValue({ ...bladeFixture, name: 'Nuovo nome' });

      const result = await service.update(IDS.BLADE_1, IDS.USER_1, { name: 'Nuovo nome' });
      expect(result.name).toBe('Nuovo nome');
    });

    it('lancia ForbiddenException se non è il proprietario', async () => {
      prisma.blade.findUnique.mockResolvedValue(bladeFixture); // ownerId = USER_1
      await expect(
        service.update(IDS.BLADE_1, IDS.USER_2, { name: 'Hack' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('lancia NotFoundException se blade non esiste', async () => {
      prisma.blade.findUnique.mockResolvedValue(null);
      await expect(
        service.update('ghost', IDS.USER_1, {}),
      ).rejects.toThrow(NotFoundException);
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
