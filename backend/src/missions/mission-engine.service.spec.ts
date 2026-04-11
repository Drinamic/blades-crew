import { Test, TestingModule } from '@nestjs/testing';
import { MissionEngineService } from './mission-engine.service';
import { PrismaService } from '../prisma/prisma.service';
import { createPrismaMock } from '../test/prisma-mock.factory';
import { missionFixture, IDS } from '../test/fixtures';
import { RoundResult } from '@prisma/client';
import { AuthService } from '../auth/auth.service';

// ─── Helper factories ─────────────────────────────────────────────────────────

function makeUserMission(overrides: {
  id?: string;
  progress?: number;
  completed?: boolean;
  expiresAt?: Date | null;
  conditionType: string;
  target: number;
  rewardAvatarId?: string | null;
}) {
  const {
    id = 'um-1',
    progress = 0,
    completed = false,
    expiresAt = new Date(Date.now() + 86_400_000),
    conditionType,
    target,
    rewardAvatarId = null,
  } = overrides;

  return {
    id,
    userId: IDS.USER_1,
    missionId: IDS.MISSION_1,
    progress,
    completed,
    expiresAt,
    mission: {
      ...missionFixture,
      condition: { type: conditionType, target },
      rewardAvatarId,
    },
  };
}

const BASE_MATCH_CTX = {
  matchId: IDS.MATCH_1,
  tournamentId: IDS.TOURNAMENT_1,
  winnerId: IDS.USER_1,
  loserId: IDS.USER_2,
  // USER_1 vince EXTREME e SPIN; USER_2 vince BURST
  rounds: [
    { result: RoundResult.EXTREME, winnerId: IDS.USER_1 },
    { result: RoundResult.SPIN,    winnerId: IDS.USER_1 },
    { result: RoundResult.BURST,   winnerId: IDS.USER_2 },
  ],
};

// ─── Setup ────────────────────────────────────────────────────────────────────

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

  // ─── updateAfterLogin — dailyStreak ────────────────────────────────────────

  describe('updateAfterLogin — dailyStreak', () => {
    const baseCtx = { userId: IDS.USER_1, isFirstLogin: false, totalMatches: 0 };

    it('imposta progress al valore corrente dello streak (giorno 1)', async () => {
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({ conditionType: 'dailyStreak', target: 3, progress: 0 }),
      ]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterLogin({ ...baseCtx, loginStreak: 1 });

      expect(prisma.userMission.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ progress: 1, completed: false }),
        }),
      );
    });

    it('imposta progress al valore corrente dello streak (giorno 2)', async () => {
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({ conditionType: 'dailyStreak', target: 3, progress: 1 }),
      ]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterLogin({ ...baseCtx, loginStreak: 2 });

      const call = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      expect(call.data).toMatchObject({ progress: 2, completed: false });
    });

    it('completa la missione quando streak >= target', async () => {
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({ conditionType: 'dailyStreak', target: 3, progress: 2 }),
      ]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterLogin({ ...baseCtx, loginStreak: 3 });

      const call = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      expect(call.data).toMatchObject({ progress: 3, completed: true });
      expect(call.data.completedAt).toBeInstanceOf(Date);
    });

    it('è idempotente: non aggiorna se loginStreak <= progress attuale (stesso giorno)', async () => {
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({ conditionType: 'dailyStreak', target: 3, progress: 2 }),
      ]);

      await service.updateAfterLogin({ ...baseCtx, loginStreak: 2 });

      expect(prisma.userMission.update).not.toHaveBeenCalled();
    });

    it('non retrocede il progress dopo un reset di streak (streak spezzato)', async () => {
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({ conditionType: 'dailyStreak', target: 3, progress: 2 }),
      ]);

      await service.updateAfterLogin({ ...baseCtx, loginStreak: 1 });

      expect(prisma.userMission.update).not.toHaveBeenCalled();
    });
  });

  // ─── updateAfterLogin — totalLogins ───────────────────────────────────────

  describe('updateAfterLogin — totalLogins', () => {
    it('incrementa di 1 ad ogni login', async () => {
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({ conditionType: 'totalLogins', target: 10, progress: 4 }),
      ]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterLogin({
        userId: IDS.USER_1, loginStreak: 1, isFirstLogin: false, totalMatches: 0,
      });

      const call = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      expect(call.data.progress).toBe(5);
    });

    it('completa quando progress raggiunge target', async () => {
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({ conditionType: 'totalLogins', target: 10, progress: 9 }),
      ]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterLogin({
        userId: IDS.USER_1, loginStreak: 1, isFirstLogin: false, totalMatches: 0,
      });

      const call = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      expect(call.data).toMatchObject({ progress: 10, completed: true });
    });
  });

  // ─── updateAfterLogin — firstLogin ────────────────────────────────────────

  describe('updateAfterLogin — firstLogin', () => {
    it('completa al primo login (isFirstLogin = true)', async () => {
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({ conditionType: 'firstLogin', target: 1, progress: 0 }),
      ]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterLogin({
        userId: IDS.USER_1, loginStreak: 1, isFirstLogin: true, totalMatches: 0,
      });

      const call = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      expect(call.data).toMatchObject({ progress: 1, completed: true });
    });

    it('non incrementa nei login successivi', async () => {
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({ conditionType: 'firstLogin', target: 1, progress: 0 }),
      ]);

      await service.updateAfterLogin({
        userId: IDS.USER_1, loginStreak: 5, isFirstLogin: false, totalMatches: 10,
      });

      expect(prisma.userMission.update).not.toHaveBeenCalled();
    });
  });

  // ─── awardMissionReward — avatar reward ───────────────────────────────────

  describe('awardMissionReward — avatar reward', () => {
    it('sblocca avatar in avatarCatalog al completamento missione', async () => {
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({
          conditionType: 'dailyStreak',
          target: 3,
          progress: 2,
          rewardAvatarId: IDS.AVATAR_1,
        }),
      ]);
      prisma.userMission.update.mockResolvedValue({});
      prisma.avatarCatalog.upsert.mockResolvedValue({});

      await service.updateAfterLogin({
        userId: IDS.USER_1, loginStreak: 3, isFirstLogin: false, totalMatches: 0,
      });

      expect(prisma.avatarCatalog.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_avatarId: { userId: IDS.USER_1, avatarId: IDS.AVATAR_1 } },
          create: expect.objectContaining({ userId: IDS.USER_1, avatarId: IDS.AVATAR_1, unlocked: true }),
          update: expect.objectContaining({ unlocked: true }),
        }),
      );
    });

    it('doppio completamento → upsert idempotente, no crash', async () => {
      // Prima volta
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({ conditionType: 'matchesWon', target: 1, progress: 0, rewardAvatarId: IDS.AVATAR_1 }),
      ]);
      prisma.userMission.update.mockResolvedValue({});
      prisma.avatarCatalog.upsert.mockResolvedValue({});

      await service.updateAfterMatch(BASE_MATCH_CTX);

      // Reset e seconda chiamata
      jest.clearAllMocks();
      prisma.userMission.findMany
        .mockResolvedValueOnce([
          makeUserMission({ conditionType: 'matchesWon', target: 1, progress: 0, rewardAvatarId: IDS.AVATAR_1 }),
        ])
        .mockResolvedValueOnce([]);
      prisma.userMission.update.mockResolvedValue({});
      prisma.avatarCatalog.upsert.mockResolvedValue({});

      await expect(service.updateAfterMatch(BASE_MATCH_CTX)).resolves.not.toThrow();
      expect(prisma.avatarCatalog.upsert).toHaveBeenCalledTimes(1);
    });

    it('missione senza rewardAvatarId → avatarCatalog.upsert non chiamato', async () => {
      prisma.userMission.findMany.mockResolvedValue([
        makeUserMission({ conditionType: 'matchesWon', target: 1, progress: 0, rewardAvatarId: null }),
      ]);
      prisma.userMission.update.mockResolvedValue({});

      prisma.userMission.findMany
        .mockResolvedValueOnce([
          makeUserMission({ conditionType: 'matchesWon', target: 1, progress: 0 }),
        ])
        .mockResolvedValueOnce([]);

      await service.updateAfterMatch(BASE_MATCH_CTX);

      expect(prisma.avatarCatalog.upsert).not.toHaveBeenCalled();
    });
  });

  // ─── updateAfterMatch — matchesWon / matchesPlayed ────────────────────────

  describe('updateAfterMatch — matchesWon / matchesPlayed', () => {
    it('incrementa matchesWon solo per il vincitore', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'matchesWon', target: 3, progress: 1 })])
        .mockResolvedValueOnce([]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterMatch(BASE_MATCH_CTX);

      expect(prisma.userMission.update).toHaveBeenCalledTimes(1);
      expect((prisma.userMission.update as jest.Mock).mock.calls[0][0].data.progress).toBe(2);
    });

    it('completa matchesWon quando progress >= target', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'matchesWon', target: 3, progress: 2 })])
        .mockResolvedValueOnce([]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterMatch(BASE_MATCH_CTX);

      const call = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      expect(call.data).toMatchObject({ progress: 3, completed: true });
    });

    it('incrementa matchesPlayed per entrambi i giocatori', async () => {
      const base = makeUserMission({ conditionType: 'matchesPlayed', target: 5, progress: 0 });
      prisma.userMission.findMany
        .mockResolvedValueOnce([{ ...base }])
        .mockResolvedValueOnce([{ ...base, id: 'um-2', userId: IDS.USER_2 }]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterMatch(BASE_MATCH_CTX);

      expect(prisma.userMission.update).toHaveBeenCalledTimes(2);
    });

    it('non incrementa matchesWon per il perdente', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'matchesWon', target: 5, progress: 1 })]);

      await service.updateAfterMatch(BASE_MATCH_CTX);

      expect(prisma.userMission.update).not.toHaveBeenCalled();
    });
  });

  // ─── updateAfterMatch — roundsPlayed / roundsWon ──────────────────────────

  describe('updateAfterMatch — roundsPlayed / roundsWon', () => {
    it('incrementa roundsPlayed del numero totale di round', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'roundsPlayed', target: 20, progress: 0 })])
        .mockResolvedValueOnce([]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterMatch(BASE_MATCH_CTX);

      expect((prisma.userMission.update as jest.Mock).mock.calls[0][0].data.progress).toBe(3);
    });

    it('incrementa roundsWon solo per i round vinti dall\'utente (2 su 3)', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'roundsWon', target: 10, progress: 0 })])
        .mockResolvedValueOnce([]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterMatch(BASE_MATCH_CTX);

      expect((prisma.userMission.update as jest.Mock).mock.calls[0][0].data.progress).toBe(2);
    });
  });

  // ─── updateAfterMatch — finish types ──────────────────────────────────────

  describe('updateAfterMatch — finish types', () => {
    it('extremeFinish: conta 1 (USER_1 vince 1 EXTREME)', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'extremeFinish', target: 5, progress: 0 })])
        .mockResolvedValueOnce([]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterMatch(BASE_MATCH_CTX);

      expect((prisma.userMission.update as jest.Mock).mock.calls[0][0].data.progress).toBe(1);
    });

    it('burstFinish: delta 0 (il BURST è vinto da USER_2, non USER_1)', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'burstFinish', target: 5, progress: 2 })])
        .mockResolvedValueOnce([]);

      await service.updateAfterMatch(BASE_MATCH_CTX);

      expect(prisma.userMission.update).not.toHaveBeenCalled();
    });

    it('spinFinish: completa missione (progress 4 + 1 SPIN = 5 = target)', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'spinFinish', target: 5, progress: 4 })])
        .mockResolvedValueOnce([]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterMatch(BASE_MATCH_CTX);

      const call = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      expect(call.data).toMatchObject({ progress: 5, completed: true });
    });

    it('overFinish: delta 0 (nessun OVER nel match)', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'overFinish', target: 5, progress: 1 })])
        .mockResolvedValueOnce([]);

      await service.updateAfterMatch(BASE_MATCH_CTX);

      expect(prisma.userMission.update).not.toHaveBeenCalled();
    });
  });

  // ─── updateAfterMatch — multiBurst ────────────────────────────────────────

  describe('updateAfterMatch — multiBurst', () => {
    const multiBurstCtx = {
      ...BASE_MATCH_CTX,
      rounds: [
        { result: RoundResult.BURST, winnerId: IDS.USER_1 },
        { result: RoundResult.BURST, winnerId: IDS.USER_1 },
        { result: RoundResult.SPIN,  winnerId: IDS.USER_2 },
      ],
    };

    it('conta 1 evento binario se burst >= threshold; completa se è la prima occorrenza (target: 1)', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'multiBurst', target: 1, progress: 0 })])
        .mockResolvedValueOnce([]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterMatch(multiBurstCtx);

      const call = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      expect(call.data).toMatchObject({ progress: 1, completed: true });
    });

    it('non conta se burst < threshold', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'multiBurst', target: 3, progress: 0 })])
        .mockResolvedValueOnce([]);

      await service.updateAfterMatch(multiBurstCtx);

      expect(prisma.userMission.update).not.toHaveBeenCalled();
    });
  });

  // ─── updateAfterMatch — perfectMatch ──────────────────────────────────────

  describe('updateAfterMatch — perfectMatch', () => {
    const perfectCtx = {
      ...BASE_MATCH_CTX,
      rounds: [
        { result: RoundResult.BURST,   winnerId: IDS.USER_1 },
        { result: RoundResult.EXTREME, winnerId: IDS.USER_1 },
        { result: RoundResult.SPIN,    winnerId: IDS.USER_1 },
      ],
    };

    it('conta 1 se il vincitore vince tutti i round', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'perfectMatch', target: 1, progress: 0 })])
        .mockResolvedValueOnce([]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterMatch(perfectCtx);

      const call = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      expect(call.data).toMatchObject({ progress: 1, completed: true });
    });

    it('non conta se il perdente vince almeno un round', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'perfectMatch', target: 1, progress: 0 })])
        .mockResolvedValueOnce([]);

      await service.updateAfterMatch(BASE_MATCH_CTX);

      expect(prisma.userMission.update).not.toHaveBeenCalled();
    });

    it('non conta per il perdente, anche in un perfect match', async () => {
      prisma.userMission.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([makeUserMission({ conditionType: 'perfectMatch', target: 1, progress: 0 })]);

      await service.updateAfterMatch(perfectCtx);

      expect(prisma.userMission.update).not.toHaveBeenCalled();
    });
  });

  // ─── updateAfterTournament ────────────────────────────────────────────────

  describe('updateAfterTournament', () => {
    it('incrementa tournamentParticipation per tutti i partecipanti', async () => {
      const base = makeUserMission({ conditionType: 'tournamentParticipation', target: 5, progress: 0 });
      prisma.userMission.findMany
        .mockResolvedValueOnce([{ ...base, userId: IDS.USER_1 }])
        .mockResolvedValueOnce([{ ...base, id: 'um-2', userId: IDS.USER_2 }]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterTournament({
        tournamentId: IDS.TOURNAMENT_1,
        winnerId: IDS.USER_1,
        participantIds: [IDS.USER_1, IDS.USER_2],
      });

      expect(prisma.userMission.update).toHaveBeenCalledTimes(2);
    });

    it('incrementa tournamentWin solo per il vincitore', async () => {
      const base = makeUserMission({ conditionType: 'tournamentWin', target: 1, progress: 0 });
      prisma.userMission.findMany
        .mockResolvedValueOnce([{ ...base, userId: IDS.USER_1 }])
        .mockResolvedValueOnce([{ ...base, id: 'um-2', userId: IDS.USER_2 }]);
      prisma.userMission.update.mockResolvedValue({});

      await service.updateAfterTournament({
        tournamentId: IDS.TOURNAMENT_1,
        winnerId: IDS.USER_1,
        participantIds: [IDS.USER_1, IDS.USER_2],
      });

      expect(prisma.userMission.update).toHaveBeenCalledTimes(1);
      const call = (prisma.userMission.update as jest.Mock).mock.calls[0][0];
      expect(call.data).toMatchObject({ progress: 1, completed: true });
    });
  });
});

// ─── AuthService.localDay — timezone edge cases ───────────────────────────────

describe('AuthService.localDay — timezone edge cases', () => {
  it('distingue giorni locali che cadono nello stesso giorno UTC', () => {
    const loginMonNight   = new Date('2025-01-06T22:30:00.000Z');
    const loginTueMorning = new Date('2025-01-06T23:30:00.000Z');

    const day1 = AuthService.localDay(loginMonNight,   'Europe/Rome');
    const day2 = AuthService.localDay(loginTueMorning, 'Europe/Rome');

    expect(day1).toBe('2025-01-06');
    expect(day2).toBe('2025-01-07');
    expect(day1).not.toBe(day2);
  });

  it('considera lo stesso giorno due login nella stessa giornata locale', () => {
    const morning = new Date('2025-01-06T07:00:00.000Z');
    const evening = new Date('2025-01-06T19:00:00.000Z');

    expect(AuthService.localDay(morning, 'Europe/Rome')).toBe(
      AuthService.localDay(evening, 'Europe/Rome'),
    );
  });

  it('gestisce il passaggio DST (ora legale → solare, ottobre)', () => {
    const loginAfterDST = new Date('2025-10-25T23:15:00.000Z');
    expect(AuthService.localDay(loginAfterDST, 'Europe/Rome')).toBe('2025-10-26');
  });

  it('restituisce il formato YYYY-MM-DD', () => {
    const date = new Date('2025-03-15T10:00:00.000Z');
    expect(AuthService.localDay(date, 'Europe/Rome')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
