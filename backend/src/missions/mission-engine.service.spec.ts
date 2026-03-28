import { Test, TestingModule } from '@nestjs/testing';
import { MissionEngineService } from './mission-engine.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { missionFixture, IDS } from '../test/fixtures';
import { RoundResult } from '@prisma/client';

describe('MissionEngineService', () => {
  let service: MissionEngineService;
  let prisma: ReturnType<typeof createPrismaMock>;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MissionEngineService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<MissionEngineService>(MissionEngineService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─── updateAfterMatch ────────────────────────────────────────────────────

  describe('updateAfterMatch', () => {
    const matchCtx = {
      matchId: IDS.MATCH_1,
      tournamentId: IDS.TOURNAMENT_1,
      winnerId: IDS.USER_1,
      loserId: IDS.USER_2,
      rounds: [
        { result: RoundResult.EXTREME, winnerId: IDS.USER_1 },
        { result: RoundResult.SPIN, winnerId: IDS.USER_1 },
        { result: RoundResult.BURST, winnerId: IDS.USER_2 },
      ],
    };

    it('incrementa il progresso della missione "matchesWon" per il vincitore', async () => {
      const mission = {
        ...missionFixture,
        type: 'DAILY' as const,
        condition: { type: 'matchesWon', target: 3 },
      };

      // Missioni attive
      prisma.mission.findMany.mockResolvedValue([mission]);

      // UserMission per winner (progress = 1) — include relazione mission
      prisma.userMission.findMany.mockResolvedValueOnce([
        {
          id: 'um-1',
          userId: IDS.USER_1,
          missionId: IDS.MISSION_1,
          progress: 1,
          completed: false,
          expiresAt: new Date(Date.now() + 86400000),
          mission,  // relazione inclusa
        },
      ]);
      // UserMission per loser
      prisma.userMission.findMany.mockResolvedValueOnce([]);

      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterMatch(matchCtx);

      // update deve essere chiamato per incrementare il progresso
      expect(prisma.userMission.update).toHaveBeenCalled();
    });

    it('marca la missione come completata quando progress >= target', async () => {
      const mission = {
        ...missionFixture,
        condition: { type: 'matchesWon', target: 3 },
      };

      prisma.mission.findMany.mockResolvedValue([mission]);

      // Progress attuale: 2 → dopo questo match diventa 3 = target
      prisma.userMission.findMany.mockResolvedValueOnce([
        {
          id: 'um-1',
          userId: IDS.USER_1,
          missionId: IDS.MISSION_1,
          progress: 2,
          completed: false,
          expiresAt: new Date(Date.now() + 86400000),
          mission,  // relazione inclusa
        },
      ]);
      prisma.userMission.findMany.mockResolvedValueOnce([]);

      prisma.userMission.update.mockResolvedValue({
        progress: 3,
        completed: true,
        completedAt: new Date(),
      });

      await service.updateAfterMatch(matchCtx);

      const updateCall = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      expect(updateCall.data).toMatchObject({
        progress: 3,
        completed: true,
      });
    });

    it('conteggia correttamente gli EXTREME finish per la missione apposita', async () => {
      const extremeMission = {
        ...missionFixture,
        id: 'mission-extreme',
        condition: { type: 'extremeFinish', target: 2 },
      };

      prisma.mission.findMany.mockResolvedValue([extremeMission]);

      // Winner ha già 0 extreme finish
      prisma.userMission.findMany.mockResolvedValueOnce([
        {
          id: 'um-extreme',
          userId: IDS.USER_1,
          missionId: 'mission-extreme',
          progress: 0,
          completed: false,
          expiresAt: new Date(Date.now() + 86400000),
          mission: extremeMission,
        },
      ]);
      prisma.userMission.findMany.mockResolvedValueOnce([]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterMatch(matchCtx); // ctx ha 1 round EXTREME vinto da USER_1

      const updateCall = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      // Deve incrementare di 1 (un EXTREME vinto da USER_1 nei rounds)
      expect(updateCall.data.progress).toBe(1);
    });
  });

  // ─── updateAfterTournament ────────────────────────────────────────────────

  describe('updateAfterTournament', () => {
    it('aggiorna missioni TOURNAMENT per i partecipanti', async () => {
      const tournamentMission = {
        ...missionFixture,
        type: 'TOURNAMENT' as const,
        condition: { type: 'tournamentParticipation', target: 1 },
      };

      prisma.mission.findMany.mockResolvedValue([tournamentMission]);
      prisma.userMission.findMany.mockResolvedValue([
        {
          id: 'um-t',
          userId: IDS.USER_1,
          missionId: IDS.MISSION_1,
          progress: 0,
          completed: false,
          expiresAt: null,
          mission: tournamentMission,
        },
      ]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterTournament({
        tournamentId: IDS.TOURNAMENT_1,
        winnerId: IDS.USER_1,
        participantIds: [IDS.USER_1, IDS.USER_2],
      });

      expect(prisma.userMission.update).toHaveBeenCalled();
    });
  });
});
