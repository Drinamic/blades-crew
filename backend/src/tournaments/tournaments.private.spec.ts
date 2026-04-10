/**
 * Test — Tornei Privati (senza inviteKey)
 *
 * Verifica:
 * 1. Solo SUPER_ADMIN può creare tornei privati
 * 2. invitedUserIds obbligatorio per tornei privati
 * 3. Iscrizione: solo utenti nella lista invitedUserIds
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

const superAdminFixture = { id: SUPER_ADMIN_ID, role: Role.SUPER_ADMIN };
const adminFixture      = { id: ADMIN_ID, role: Role.ADMIN };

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
    const basePrivateDto = {
      name: 'Torneo Segreto',
      type: TournamentType.SINGLE_ELIMINATION,
      isPrivate: true,
      invitedUserIds: [USER_1_ID, USER_2_ID],
    };

    it('SUPER_ADMIN con invitedUserIds → torneo creato', async () => {
      prisma.user.findUnique.mockResolvedValue(superAdminFixture);
      prisma.tournament.create.mockResolvedValue({
        id: TOUR_ID,
        ...basePrivateDto,
      });

      const result = await service.create(SUPER_ADMIN_ID, basePrivateDto);

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: SUPER_ADMIN_ID },
        select: { role: true },
      });
      expect(result.isPrivate).toBe(true);
    });

    it('salva correttamente invitedUserIds', async () => {
      prisma.user.findUnique.mockResolvedValue(superAdminFixture);

      let capturedData: any = null;
      prisma.tournament.create.mockImplementation((args) => {
        capturedData = args.data;
        return Promise.resolve({ id: TOUR_ID, ...args.data });
      });

      await service.create(SUPER_ADMIN_ID, basePrivateDto);

      expect(capturedData.invitedUserIds).toEqual([USER_1_ID, USER_2_ID]);
    });

    it('nessuna inviteKey salvata (rimossa dal sistema)', async () => {
      prisma.user.findUnique.mockResolvedValue(superAdminFixture);

      let capturedData: any = null;
      prisma.tournament.create.mockImplementation((args) => {
        capturedData = args.data;
        return Promise.resolve({ id: TOUR_ID, ...args.data });
      });

      await service.create(SUPER_ADMIN_ID, basePrivateDto);

      expect(capturedData).not.toHaveProperty('inviteKey');
      expect(capturedData).not.toHaveProperty('inviteKeyExpiresAt');
    });

    it('ADMIN normale → ForbiddenException', async () => {
      prisma.user.findUnique.mockResolvedValue(adminFixture);

      await expect(service.create(ADMIN_ID, basePrivateDto)).rejects.toThrow(ForbiddenException);
      expect(prisma.tournament.create).not.toHaveBeenCalled();
    });

    it('SUPER_ADMIN senza invitedUserIds → BadRequestException', async () => {
      prisma.user.findUnique.mockResolvedValue(superAdminFixture);

      await expect(
        service.create(SUPER_ADMIN_ID, {
          name: 'Senza Invitati',
          type: TournamentType.SINGLE_ELIMINATION,
          isPrivate: true,
          // invitedUserIds assente
        }),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.tournament.create).not.toHaveBeenCalled();
    });

    it('SUPER_ADMIN con invitedUserIds vuoto → BadRequestException', async () => {
      prisma.user.findUnique.mockResolvedValue(superAdminFixture);

      await expect(
        service.create(SUPER_ADMIN_ID, {
          name: 'Lista Vuota',
          type: TournamentType.SINGLE_ELIMINATION,
          isPrivate: true,
          invitedUserIds: [],
        }),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.tournament.create).not.toHaveBeenCalled();
    });

    it('torneo pubblico → nessun controllo ruolo, nessun invito richiesto', async () => {
      const publicDto = {
        name: 'Torneo Pubblico',
        type: TournamentType.ROUND_ROBIN,
        isPrivate: false,
      };

      prisma.tournament.create.mockResolvedValue({
        id: TOUR_ID,
        ...publicDto,
        invitedUserIds: [],
      });

      const result = await service.create(ADMIN_ID, publicDto);

      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(result.isPrivate).toBe(false);
    });
  });

  // ─── Iscrizione a tornei privati ──────────────────────────────────────────

  describe('register — controllo accesso tornei privati', () => {
    function privateTournamentBase(overrides: Partial<any> = {}) {
      return {
        status: TournamentStatus.PENDING,
        config: {},
        isPrivate: true,
        invitedUserIds: [USER_1_ID],
        registrations: [],
        ...overrides,
      };
    }

    const comboDto = { comboIds: ['cmbo-0000-0000-0000-000000000001'] };

    beforeEach(() => {
      // Default: utente normale (USER)
      prisma.user.findUnique.mockResolvedValue({ role: Role.USER });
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

    it('utente NON nella lista → ForbiddenException', async () => {
      prisma.tournament.findUnique.mockResolvedValue(privateTournamentBase());

      await expect(
        service.register(TOUR_ID, USER_2_ID, comboDto),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.tournamentRegistration.create).not.toHaveBeenCalled();
    });

    it('lista invitedUserIds vuota → tutti esclusi → ForbiddenException', async () => {
      prisma.tournament.findUnique.mockResolvedValue(
        privateTournamentBase({ invitedUserIds: [] }),
      );

      await expect(
        service.register(TOUR_ID, USER_1_ID, comboDto),
      ).rejects.toThrow(ForbiddenException);
    });

    it('SUPER_ADMIN non nella lista → iscrizione OK (bypass)', async () => {
      prisma.tournament.findUnique.mockResolvedValue(
        privateTournamentBase({ invitedUserIds: [] }), // lista vuota
      );
      prisma.user.findUnique.mockResolvedValue({ role: Role.SUPER_ADMIN });
      prisma.combo.findMany.mockResolvedValue([
        { id: comboDto.comboIds[0], userId: SUPER_ADMIN_ID },
      ]);
      prisma.tournamentRegistration.create.mockResolvedValue({ id: 'reg-sa', selectedCombos: [] });

      const result = await service.register(TOUR_ID, SUPER_ADMIN_ID, comboDto);
      expect(result).toBeDefined();
      expect(prisma.tournamentRegistration.create).toHaveBeenCalled();
    });

    it('torneo pubblico → iscrizione libera, nessun check ruolo', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        status: TournamentStatus.PENDING,
        config: {},
        isPrivate: false,
        invitedUserIds: [],
        registrations: [],
      });
      prisma.combo.findMany.mockResolvedValue([
        { id: comboDto.comboIds[0], userId: USER_2_ID },
      ]);
      prisma.tournamentRegistration.create.mockResolvedValue({ id: 'reg-2' });

      const result = await service.register(TOUR_ID, USER_2_ID, comboDto);
      expect(result).toBeDefined();
      // Per tornei pubblici non si chiama findUnique per il ruolo
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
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
  });
});
