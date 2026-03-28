import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { MatchStatus, MatchPhase } from '@prisma/client';
import { MatchesService } from './matches.service';
import { PrismaService } from '../prisma/prisma.service';
import { GatewayService } from '../gateway/gateway.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { matchFixture, IDS } from '../test/fixtures';

describe('MatchesService', () => {
  let service: MatchesService;
  let prisma: ReturnType<typeof createPrismaMock>;
  let gatewayService: jest.Mocked<GatewayService>;

  beforeEach(async () => {
    prisma = createPrismaMock();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MatchesService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: GatewayService,
          useValue: { emitMatchOpened: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    service = module.get<MatchesService>(MatchesService);
    gatewayService = module.get(GatewayService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── createMatch ─────────────────────────────────────────────────────────

  describe('createMatch', () => {
    it('crea un match con i parametri forniti', async () => {
      prisma.match.create.mockResolvedValue(matchFixture);

      const dto = {
        tournamentId: IDS.TOURNAMENT_1,
        player1Id: IDS.USER_1,
        player2Id: IDS.USER_2,
        phase: MatchPhase.GROUP,
        groupId: null,
      };
      const result = await service.createMatch(dto);

      expect(prisma.match.create).toHaveBeenCalled();
      expect(result).toEqual(matchFixture);
    });
  });

  // ─── findById ─────────────────────────────────────────────────────────────

  describe('findById', () => {
    it('restituisce il match se trovato', async () => {
      prisma.match.findUnique.mockResolvedValue(matchFixture);

      const result = await service.findById(IDS.MATCH_1);

      expect(result).toEqual(matchFixture);
    });

    it('lancia NotFoundException se match non trovato', async () => {
      prisma.match.findUnique.mockResolvedValue(null);

      await expect(service.findById('ghost')).rejects.toThrow(NotFoundException);
    });
  });

  // ─── findByTournament ─────────────────────────────────────────────────────

  describe('findByTournament', () => {
    it('restituisce i match del torneo', async () => {
      prisma.match.findMany.mockResolvedValue([matchFixture]);

      const result = await service.findByTournament(IDS.TOURNAMENT_1);

      expect(prisma.match.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tournamentId: IDS.TOURNAMENT_1 } }),
      );
      expect(result).toHaveLength(1);
    });
  });

  // ─── findByUser ───────────────────────────────────────────────────────────

  describe('findByUser', () => {
    it('restituisce i match di un utente', async () => {
      prisma.match.findMany.mockResolvedValue([matchFixture]);

      const result = await service.findByUser(IDS.USER_1);

      expect(prisma.match.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ player1Id: IDS.USER_1 }, { player2Id: IDS.USER_1 }],
          }),
        }),
      );
      expect(result).toHaveLength(1);
    });
  });

  // ─── openMatch ────────────────────────────────────────────────────────────

  describe('openMatch', () => {
    it('passa il match da PENDING a IN_PROGRESS', async () => {
      const pendingMatch = { ...matchFixture, status: MatchStatus.PENDING };
      const updatedMatch = { ...matchFixture, status: MatchStatus.IN_PROGRESS };

      prisma.match.findUnique.mockResolvedValue(pendingMatch);
      prisma.match.update.mockResolvedValue(updatedMatch);

      const result = await service.openMatch(IDS.MATCH_1);

      expect(prisma.match.update).toHaveBeenCalledWith({
        where: { id: IDS.MATCH_1 },
        data: { status: MatchStatus.IN_PROGRESS },
      });
      expect(result.status).toBe(MatchStatus.IN_PROGRESS);
    });

    it('lancia NotFoundException se match non trovato', async () => {
      prisma.match.findUnique.mockResolvedValue(null);

      await expect(service.openMatch('ghost')).rejects.toThrow(NotFoundException);
    });

    it('lancia BadRequestException se match non è PENDING', async () => {
      prisma.match.findUnique.mockResolvedValue({
        ...matchFixture,
        status: MatchStatus.IN_PROGRESS,
      });

      await expect(service.openMatch(IDS.MATCH_1)).rejects.toThrow(BadRequestException);
    });

    it('emette evento WebSocket dopo l apertura', async () => {
      const pendingMatch = { ...matchFixture, status: MatchStatus.PENDING };
      const updatedMatch = {
        ...matchFixture,
        status: MatchStatus.IN_PROGRESS,
        tournamentId: IDS.TOURNAMENT_1,
      };

      prisma.match.findUnique.mockResolvedValue(pendingMatch);
      prisma.match.update.mockResolvedValue(updatedMatch);

      await service.openMatch(IDS.MATCH_1);

      // Attende eventuale promise async del .catch()
      await new Promise((r) => setImmediate(r));

      expect(gatewayService.emitMatchOpened).toHaveBeenCalledWith(
        IDS.TOURNAMENT_1,
        IDS.MATCH_1,
      );
    });
  });
});
