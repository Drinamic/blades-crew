/**
 * Test — Tornei Privati
 *
 * Verifica:
 * 1. Solo SUPER_ADMIN può creare tornei privati
 * 2. inviteKey auto-generata se non fornita
 * 3. Iscrizione: accesso tramite inviteKey o lista invitedUserIds
 * 4. Utente non invitato → ForbiddenException
 * 5. Tornei pubblici: comportamento invariato
 */

import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { TournamentType, TournamentStatus, Role } from '@prisma/client';
import { TournamentsService } from './tournaments.service';
import { PrismaService } from '../prisma/prisma.service';
import { RoundsService } from '../rounds/rounds.service';
import { GatewayService } from '../gateway/gateway.service';
import { createPrismaMock } from '../test/prisma-mock.factory';

// ─── Mock dipendenze ──────────────────────────────────────────────────────────

const roundsServiceMock = {
  generateSingleEliminationBracket: jest.fn().mockResolvedValue(undefined),
  generateSwissRound: jest.fn().mockResolvedValue(undefined),
  generateKnockoutFromGroups: jest.fn().mockResolvedValue(undefined),
  generateSwissTopCut: jest.fn().mockResolvedValue(undefined),
  getSwissActiveParticipants: jest.fn().mockResolvedValue([]),
};

const gatewayMock = {
  emitTournamentStarted: jest.fn().mockResolvedValue(undefined),
  emitBracketUpdated: jest.fn().mockResolvedValue(undefined),
  emitPhaseAdvanced: jest.fn().mockResolvedValue(undefined),
};

// ─── UUID deterministici ─────────────────────────────────────────────────────

const SUPER_ADMIN_ID = 'user-super-0000-0000-000000000001';
const ADMIN_ID       = 'user-admin-0000-0000-000000000002';
const USER_1_ID      = 'user-p1000-0000-0000-000000000003';
const USER_2_ID      = 'user-p2000-0000-0000-000000000004';
const TOUR_ID        = 'tour-priv-0000-0000-000000000001';

const superAdminFixture = {
  id: SUPER_ADMIN_ID,
  role: Role.SUPER_ADMIN,
};

const adminFixture = {
  id: ADMIN_ID,
  role: Role.ADMIN,
};

// ─── Suite ───────────────────────────────────────────────────────────────────

describe('TournamentsService — Tornei Privati', () => {
  let service: TournamentsService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TournamentsService,
        { provide: PrismaService, useValue: prisma },
        { provide: RoundsService, useValue: roundsServiceMock },
        { provide: GatewayService, useValue: gatewayMock },
      ],
    }).compile();

    service = module.get<TournamentsService>(TournamentsService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── Creazione tornei privati ─────────────────────────────────────────────

  describe('create — tornei privati', () => {
    const dto = {
      name: 'Torneo Segreto',
      type: TournamentType.SINGLE_ELIMINATION,
      isPrivate: true,
    };

    it('SUPER_ADMIN può creare un torneo privato', async () => {
      prisma.user.findUnique.mockResolvedValue(superAdminFixture);
      prisma.tournament.create.mockResolvedValue({
        id: TOUR_ID,
        name: dto.name,
        type: dto.type,
        isPrivate: true,
        inviteKey: 'ABCD1234',
        invitedUserIds: [],
      });

      const result = await service.create(SUPER_ADMIN_ID, dto);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: SUPER_ADMIN_ID },
        select: { role: true },
      });
      expect(result.isPrivate).toBe(true);
    });

    it('ADMIN normale → ForbiddenException per torneo privato', async () => {
      prisma.user.findUnique.mockResolvedValue(adminFixture);

      await expect(service.create(ADMIN_ID, dto)).rejects.toThrow(ForbiddenException);

      // Non deve creare nulla
      expect(prisma.tournament.create).not.toHaveBeenCalled();
    });

    it('auto-genera inviteKey se non fornita', async () => {
      prisma.user.findUnique.mockResolvedValue(superAdminFixture);

      let capturedData: any = null;
      prisma.tournament.create.mockImplementation((args) => {
        capturedData = args.data;
        return Promise.resolve({ id: TOUR_ID, ...args.data });
      });

      await service.create(SUPER_ADMIN_ID, dto);

      expect(capturedData.inviteKey).toBeDefined();
      expect(typeof capturedData.inviteKey).toBe('string');
      expect(capturedData.inviteKey.length).toBeGreaterThanOrEqual(6);
    });

    it('usa la inviteKey personalizzata se fornita', async () => {
      prisma.user.findUnique.mockResolvedValue(superAdminFixture);

      let capturedData: any = null;
      prisma.tournament.create.mockImplementation((args) => {
        capturedData = args.data;
        return Promise.resolve({ id: TOUR_ID, ...args.data });
      });

      await service.create(SUPER_ADMIN_ID, {
        ...dto,
        inviteKey: 'MYKEY42',
      });

      expect(capturedData.inviteKey).toBe('MYKEY42');
    });

    it('torneo pubblico → nessuna inviteKey, nessun controllo ruolo', async () => {
      const publicDto = {
        name: 'Torneo Pubblico',
        type: TournamentType.ROUND_ROBIN,
        isPrivate: false,
      };

      prisma.tournament.create.mockResolvedValue({
        id: TOUR_ID,
        name: publicDto.name,
        type: publicDto.type,
        isPrivate: false,
        inviteKey: null,
        invitedUserIds: [],
      });

      const result = await service.create(ADMIN_ID, publicDto);

      // Non deve aver chiamato findUnique per controllo ruolo
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(result.isPrivate).toBe(false);
    });

    it('salva invitedUserIds correttamente', async () => {
      prisma.user.findUnique.mockResolvedValue(superAdminFixture);

      let capturedData: any = null;
      prisma.tournament.create.mockImplementation((args) => {
        capturedData = args.data;
        return Promise.resolve({ id: TOUR_ID, ...args.data });
      });

      await service.create(SUPER_ADMIN_ID, {
        ...dto,
        invitedUserIds: [USER_1_ID, USER_2_ID],
      });

      expect(capturedData.invitedUserIds).toEqual([USER_1_ID, USER_2_ID]);
    });
  });

  // ─── Iscrizione a tornei privati ──────────────────────────────────────────

  describe('register — controllo accesso tornei privati', () => {
    const INVITE_KEY = 'SECRET99';

    /** Torneo privato con 1 invitato e inviteKey */
    function privateTournamentBase(overrides: Partial<any> = {}) {
      return {
        status: TournamentStatus.PENDING,
        config: {},
        isPrivate: true,
        inviteKey: INVITE_KEY,
        inviteKeyExpiresAt: null, // nessuna scadenza di default
        invitedUserIds: [USER_1_ID],
        registrations: [],
        ...overrides,
      };
    }

    const comboDto = {
      comboIds: ['cmbo-0000-0000-0000-000000000001'],
    };

    beforeEach(() => {
      // Combo dell'utente: mock valido
      prisma.combo.findMany.mockResolvedValue([
        { id: comboDto.comboIds[0], userId: USER_1_ID },
      ]);
      prisma.tournamentRegistration.create.mockResolvedValue({
        id: 'reg-1',
        tournamentId: TOUR_ID,
        userId: USER_1_ID,
        selectedCombos: [],
      });
    });

    it('utente nella lista invitedUserIds → iscrizione OK', async () => {
      prisma.tournament.findUnique.mockResolvedValue(privateTournamentBase());

      const result = await service.register(TOUR_ID, USER_1_ID, comboDto);

      expect(result).toBeDefined();
      expect(prisma.tournamentRegistration.create).toHaveBeenCalled();
    });

    it('utente con inviteKey corretta (non nella lista) → iscrizione OK', async () => {
      prisma.tournament.findUnique.mockResolvedValue(
        privateTournamentBase({ invitedUserIds: [] }), // USER_1 non nella lista
      );
      prisma.combo.findMany.mockResolvedValue([
        { id: comboDto.comboIds[0], userId: USER_1_ID },
      ]);

      const result = await service.register(TOUR_ID, USER_1_ID, {
        ...comboDto,
        inviteKey: INVITE_KEY, // Chiave corretta
      });

      expect(result).toBeDefined();
    });

    it('utente non invitato e senza inviteKey → ForbiddenException', async () => {
      prisma.tournament.findUnique.mockResolvedValue(
        privateTournamentBase({ invitedUserIds: [] }),
      );

      await expect(
        service.register(TOUR_ID, USER_2_ID, comboDto),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.tournamentRegistration.create).not.toHaveBeenCalled();
    });

    it('utente con inviteKey sbagliata → ForbiddenException', async () => {
      prisma.tournament.findUnique.mockResolvedValue(
        privateTournamentBase({ invitedUserIds: [] }),
      );

      await expect(
        service.register(TOUR_ID, USER_2_ID, {
          ...comboDto,
          inviteKey: 'WRONGKEY',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('torneo pubblico → nessun controllo accesso, iscrizione libera', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        status: TournamentStatus.PENDING,
        config: {},
        isPrivate: false,
        inviteKey: null,
        invitedUserIds: [],
        registrations: [],
      });
      prisma.combo.findMany.mockResolvedValue([
        { id: comboDto.comboIds[0], userId: USER_2_ID },
      ]);
      prisma.tournamentRegistration.create.mockResolvedValue({ id: 'reg-2' });

      // Utente qualsiasi, nessuna chiave
      const result = await service.register(TOUR_ID, USER_2_ID, comboDto);
      expect(result).toBeDefined();
    });

    it('torneo non trovato → NotFoundException', async () => {
      prisma.tournament.findUnique.mockResolvedValue(null);

      await expect(
        service.register('ghost-id', USER_1_ID, comboDto),
      ).rejects.toThrow(NotFoundException);
    });

    it('torneo privato già ACTIVE → BadRequestException (iscrizioni chiuse)', async () => {
      prisma.tournament.findUnique.mockResolvedValue(
        privateTournamentBase({ status: TournamentStatus.ACTIVE }),
      );

      await expect(
        service.register(TOUR_ID, USER_1_ID, comboDto),
      ).rejects.toThrow(BadRequestException);
    });

    it('inviteKey case-sensitive: "secret99" != "SECRET99" → ForbiddenException', async () => {
      prisma.tournament.findUnique.mockResolvedValue(
        privateTournamentBase({ invitedUserIds: [] }),
      );

      await expect(
        service.register(TOUR_ID, USER_2_ID, {
          ...comboDto,
          inviteKey: 'secret99', // minuscolo
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    // ─── inviteKeyExpiresAt ────────────────────────────────────────────────

    it('inviteKey valida ma scaduta → ForbiddenException', async () => {
      const expiredDate = new Date(Date.now() - 60 * 60 * 1000); // 1 ora fa
      prisma.tournament.findUnique.mockResolvedValue(
        privateTournamentBase({
          invitedUserIds: [],
          inviteKeyExpiresAt: expiredDate,
        }),
      );

      await expect(
        service.register(TOUR_ID, USER_2_ID, {
          ...comboDto,
          inviteKey: INVITE_KEY, // chiave corretta ma scaduta
        }),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.tournamentRegistration.create).not.toHaveBeenCalled();
    });

    it('inviteKey valida e non scaduta → iscrizione OK', async () => {
      const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000); // domani
      prisma.tournament.findUnique.mockResolvedValue(
        privateTournamentBase({
          invitedUserIds: [],
          inviteKeyExpiresAt: futureDate,
        }),
      );
      prisma.combo.findMany.mockResolvedValue([
        { id: comboDto.comboIds[0], userId: USER_2_ID },
      ]);
      prisma.tournamentRegistration.create.mockResolvedValue({ id: 'reg-x' });

      const result = await service.register(TOUR_ID, USER_2_ID, {
        ...comboDto,
        inviteKey: INVITE_KEY,
      });

      expect(result).toBeDefined();
    });

    it('inviteKeyExpiresAt null (nessuna scadenza) → inviteKey valida per sempre', async () => {
      prisma.tournament.findUnique.mockResolvedValue(
        privateTournamentBase({
          invitedUserIds: [],
          inviteKeyExpiresAt: null, // nessuna scadenza
        }),
      );
      prisma.combo.findMany.mockResolvedValue([
        { id: comboDto.comboIds[0], userId: USER_2_ID },
      ]);
      prisma.tournamentRegistration.create.mockResolvedValue({ id: 'reg-y' });

      const result = await service.register(TOUR_ID, USER_2_ID, {
        ...comboDto,
        inviteKey: INVITE_KEY,
      });

      expect(result).toBeDefined();
    });

    it('utente nella lista invitedUserIds bypassa controllo scadenza inviteKey', async () => {
      const expiredDate = new Date(Date.now() - 60 * 60 * 1000); // scaduta
      prisma.tournament.findUnique.mockResolvedValue(
        privateTournamentBase({
          invitedUserIds: [USER_1_ID], // USER_1 nella lista
          inviteKeyExpiresAt: expiredDate,
        }),
      );
      prisma.combo.findMany.mockResolvedValue([
        { id: comboDto.comboIds[0], userId: USER_1_ID },
      ]);
      prisma.tournamentRegistration.create.mockResolvedValue({ id: 'reg-z' });

      // USER_1 è invitato direttamente, non usa la key → nessun errore scadenza
      const result = await service.register(TOUR_ID, USER_1_ID, comboDto);

      expect(result).toBeDefined();
    });
  });

  // ─── create con expiresAt ──────────────────────────────────────────────────

  describe('create — inviteKeyExpiresAt', () => {
    it('salva inviteKeyExpiresAt come Date', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'SUPER_ADMIN' });

      let capturedData: any = null;
      prisma.tournament.create.mockImplementation((args) => {
        capturedData = args.data;
        return Promise.resolve({ id: TOUR_ID, ...args.data });
      });

      const expiresAt = '2026-12-31T23:59:00.000Z';
      await service.create(SUPER_ADMIN_ID, {
        name: 'Torneo Scadente',
        type: 'SINGLE_ELIMINATION' as any,
        isPrivate: true,
        inviteKeyExpiresAt: expiresAt,
      });

      expect(capturedData.inviteKeyExpiresAt).toBeInstanceOf(Date);
      expect(capturedData.inviteKeyExpiresAt.toISOString()).toBe(expiresAt);
    });

    it('senza expiresAt → inviteKeyExpiresAt è undefined (nessun campo)', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'SUPER_ADMIN' });

      let capturedData: any = null;
      prisma.tournament.create.mockImplementation((args) => {
        capturedData = args.data;
        return Promise.resolve({ id: TOUR_ID, ...args.data });
      });

      await service.create(SUPER_ADMIN_ID, {
        name: 'Torneo Eterno',
        type: 'SINGLE_ELIMINATION' as any,
        isPrivate: true,
      });

      expect(capturedData.inviteKeyExpiresAt).toBeUndefined();
    });
  });
});
