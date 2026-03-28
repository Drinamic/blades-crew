import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TournamentStatus, TournamentType } from '@prisma/client';
import { TournamentsService } from './tournaments.service';
import { PrismaService } from '../prisma/prisma.service';
import { RoundsService } from '../rounds/rounds.service';
import { GatewayService } from '../gateway/gateway.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { tournamentFixture, IDS } from '../test/fixtures';

const roundsServiceMock = {
  generateSingleEliminationBracket: jest.fn().mockResolvedValue(undefined),
  generateSwissRound: jest.fn().mockResolvedValue(undefined),
  generateKnockoutFromGroups: jest.fn().mockResolvedValue(undefined),
  generateSwissTopCut: jest.fn().mockResolvedValue(undefined),
  getSwissActiveParticipants: jest.fn().mockResolvedValue([IDS.USER_1, IDS.USER_2]),
};

const gatewayMock = {
  emitTournamentStarted: jest.fn().mockResolvedValue(undefined),
  emitBracketUpdated: jest.fn().mockResolvedValue(undefined),
  emitPhaseAdvanced: jest.fn().mockResolvedValue(undefined),
};

describe('TournamentsService', () => {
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

  // ─── create ───────────────────────────────────────────────────────────────

  describe('create', () => {
    it('crea un torneo con status PENDING', async () => {
      prisma.tournament.create.mockResolvedValue(tournamentFixture);

      const result = await service.create(IDS.ADMIN, {
        name: 'Test Tournament',
        type: TournamentType.ROUND_ROBIN,
      });

      expect(result.status).toBe(TournamentStatus.PENDING);
      expect(result.type).toBe(TournamentType.ROUND_ROBIN);
    });
  });

  // ─── register ─────────────────────────────────────────────────────────────

  describe('register', () => {
    it('iscrive un utente con le sue combo', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        ...tournamentFixture,
        registrations: [],
        config: {},
      });
      prisma.combo.findMany.mockResolvedValue([{ id: IDS.COMBO_1, userId: IDS.USER_1 }]);
      prisma.tournamentRegistration.create.mockResolvedValue({
        id: 'reg-1',
        tournamentId: IDS.TOURNAMENT_1,
        userId: IDS.USER_1,
        selectedCombos: [{ comboId: IDS.COMBO_1 }],
      });

      const result = await service.register(IDS.TOURNAMENT_1, IDS.USER_1, {
        comboIds: [IDS.COMBO_1],
      });

      expect(result).toBeDefined();
      expect(prisma.tournamentRegistration.create).toHaveBeenCalledTimes(1);
    });

    it('lancia BadRequestException se il torneo non è in PENDING', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        ...tournamentFixture,
        status: TournamentStatus.ACTIVE,
        registrations: [],
        config: {},
      });

      await expect(
        service.register(IDS.TOURNAMENT_1, IDS.USER_1, { comboIds: [IDS.COMBO_1] }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lancia BadRequestException se l\'utente è già iscritto', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        ...tournamentFixture,
        status: TournamentStatus.PENDING,
        // user_1 già iscritto
        registrations: [{ userId: IDS.USER_1 }],
        config: {},
      });

      await expect(
        service.register(IDS.TOURNAMENT_1, IDS.USER_1, { comboIds: [IDS.COMBO_1] }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lancia BadRequestException se le combo non appartengono all\'utente', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        ...tournamentFixture,
        registrations: [],
        config: {},
      });
      // Combo trovate: 0 (nessuna appartiene a USER_1)
      prisma.combo.findMany.mockResolvedValue([]);

      await expect(
        service.register(IDS.TOURNAMENT_1, IDS.USER_1, { comboIds: [IDS.COMBO_1] }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── unregister ───────────────────────────────────────────────────────────

  describe('unregister', () => {
    it('rimuove l\'iscrizione se il torneo è in PENDING', async () => {
      prisma.tournamentRegistration.findUnique.mockResolvedValue({
        id: 'reg-1',
        tournamentId: IDS.TOURNAMENT_1,
        userId: IDS.USER_1,
        tournament: { status: TournamentStatus.PENDING },
      });
      prisma.tournamentRegistration.delete.mockResolvedValue({});

      await service.unregister(IDS.TOURNAMENT_1, IDS.USER_1);
      expect(prisma.tournamentRegistration.delete).toHaveBeenCalledTimes(1);
    });

    it('lancia BadRequestException se il torneo è già iniziato', async () => {
      prisma.tournamentRegistration.findUnique.mockResolvedValue({
        id: 'reg-1',
        tournament: { status: TournamentStatus.ACTIVE },
      });

      await expect(
        service.unregister(IDS.TOURNAMENT_1, IDS.USER_1),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── startTournament ──────────────────────────────────────────────────────

  describe('startTournament', () => {
    it('avvia un ROUND_ROBIN con ≥2 partecipanti', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        ...tournamentFixture,
        status: TournamentStatus.PENDING,
        type: TournamentType.ROUND_ROBIN,
        registrations: [{ userId: IDS.USER_1 }, { userId: IDS.USER_2 }],
      });

      prisma.tournamentStanding.createMany = jest.fn().mockResolvedValue({ count: 2 });
      prisma.match.createMany.mockResolvedValue({ count: 1 });
      prisma.tournament.update.mockResolvedValue({
        ...tournamentFixture,
        status: TournamentStatus.ACTIVE,
      });

      const result = await service.startTournament(IDS.TOURNAMENT_1);
      expect(result.status).toBe(TournamentStatus.ACTIVE);
    });

    it('lancia BadRequestException se meno di 2 iscritti', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        ...tournamentFixture,
        status: TournamentStatus.PENDING,
        registrations: [{ userId: IDS.USER_1 }], // solo 1 iscritto
      });

      await expect(
        service.startTournament(IDS.TOURNAMENT_1),
      ).rejects.toThrow(BadRequestException);
    });

    it('lancia BadRequestException se torneo non è in PENDING', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        ...tournamentFixture,
        status: TournamentStatus.ACTIVE,
        registrations: [{ userId: IDS.USER_1 }, { userId: IDS.USER_2 }],
      });

      await expect(
        service.startTournament(IDS.TOURNAMENT_1),
      ).rejects.toThrow(BadRequestException);
    });

    it('lancia NotFoundException se torneo non esiste', async () => {
      prisma.tournament.findUnique.mockResolvedValue(null);
      await expect(service.startTournament('ghost')).rejects.toThrow(NotFoundException);
    });

    it('avvia SINGLE_ELIMINATION e chiama generateSingleEliminationBracket', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        ...tournamentFixture,
        type: TournamentType.SINGLE_ELIMINATION,
        status: TournamentStatus.PENDING,
        registrations: [{ userId: IDS.USER_1 }, { userId: IDS.USER_2 }],
      });

      prisma.tournamentStanding.createMany = jest.fn().mockResolvedValue({ count: 2 });
      prisma.tournament.update.mockResolvedValue({
        ...tournamentFixture,
        status: TournamentStatus.ACTIVE,
      });

      await service.startTournament(IDS.TOURNAMENT_1);

      expect(roundsServiceMock.generateSingleEliminationBracket).toHaveBeenCalledWith(
        IDS.TOURNAMENT_1,
        [IDS.USER_1, IDS.USER_2],
      );
    });

    it('avvia SWISS e chiama generateSwissRound per il turno 1', async () => {
      prisma.tournament.findUnique.mockResolvedValue({
        ...tournamentFixture,
        type: TournamentType.SWISS,
        status: TournamentStatus.PENDING,
        registrations: [{ userId: IDS.USER_1 }, { userId: IDS.USER_2 }],
        config: { swissRounds: 3, topCut: 2 },
      });

      prisma.tournamentStanding.createMany = jest.fn().mockResolvedValue({ count: 2 });
      prisma.tournament.update.mockResolvedValue({
        ...tournamentFixture,
        status: TournamentStatus.ACTIVE,
      });

      await service.startTournament(IDS.TOURNAMENT_1);

      expect(roundsServiceMock.generateSwissRound).toHaveBeenCalledWith(
        IDS.TOURNAMENT_1,
        expect.any(Array),
        1,
      );
    });
  });

  // ─── getStandings ─────────────────────────────────────────────────────────

  describe('getStandings', () => {
    it('restituisce la classifica ordinata', async () => {
      prisma.tournamentStanding.findMany.mockResolvedValue([
        { userId: IDS.USER_1, points: 6, wins: 2, losses: 0, groupId: 'MAIN', pointDiff: 4 },
        { userId: IDS.USER_2, points: 0, wins: 0, losses: 2, groupId: 'MAIN', pointDiff: -4 },
      ]);

      const result = await service.getStandings(IDS.TOURNAMENT_1);
      expect(result).toHaveLength(2);
    });
  });
});
