/**
 * Fixture condivise per i test unitari.
 * Tutti gli oggetti sono coerenti tra loro (stessi UUID).
 */
import { Role, MatchStatus, RoundResult, TournamentStatus, TournamentType, MatchPhase } from '@prisma/client';

// ─── UUID deterministici ──────────────────────────────────────────────────────

export const IDS = {
  USER_1:        'user-0000-0000-0000-000000000001',
  USER_2:        'user-0000-0000-0000-000000000002',
  ADMIN:         'user-0000-0000-0000-000000000099',
  BLADE_CAT_1:   'bcat-0000-0000-0000-000000000001',
  RACKET_CAT_1:  'rcat-0000-0000-0000-000000000001',
  TIP_CAT_1:     'tcat-0000-0000-0000-000000000001',
  BLADE_1:       'blad-0000-0000-0000-000000000001',
  RACKET_1:      'rack-0000-0000-0000-000000000001',
  TIP_1:         'tip0-0000-0000-0000-000000000001',
  COMBO_1:       'cmbo-0000-0000-0000-000000000001',
  COMBO_2:       'cmbo-0000-0000-0000-000000000002',
  TOURNAMENT_1:  'tour-0000-0000-0000-000000000001',
  MATCH_1:       'mtch-0000-0000-0000-000000000001',
  ROUND_1:       'rnd0-0000-0000-0000-000000000001',
  BADGE_1:       'badg-0000-0000-0000-000000000001',
  MISSION_1:     'miss-0000-0000-0000-000000000001',
} as const;

// ─── Entità fixture ───────────────────────────────────────────────────────────

export const userFixture = {
  id: IDS.USER_1,
  username: 'player1',
  email: 'player1@test.com',
  passwordHash: '$2b$10$hash',
  role: Role.USER,
  avatarUrl: null,
  fcmToken: null,
  totalWins: 5,
  totalLosses: 2,
  tournamentsWon: 1,
  currentWinStreak: 2,
  maxWinStreak: 4,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  badges: [],
  missions: [],
  registrations: [],
};

export const adminFixture = {
  ...userFixture,
  id: IDS.ADMIN,
  username: 'admin',
  email: 'admin@test.com',
  role: Role.SUPER_ADMIN,
};

export const bladeCatalogFixture = {
  id: IDS.BLADE_CAT_1,
  name: 'Dran Sword',
  slug: 'dran-sword',
  type: 'ATTACK',
  description: 'Blade di attacco',
  weight: 32.5,
  balance: 7,
  stamina: 5,
  power: 9,
  burst: 6,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};

export const racketCatalogFixture = {
  id: IDS.RACKET_CAT_1,
  name: 'Wizard Rod',
  slug: 'wizard-rod',
  type: 'BALANCE',
  description: null,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};

export const tipCatalogFixture = {
  id: IDS.TIP_CAT_1,
  name: 'Flat',
  slug: 'flat',
  type: 'STAMINA',
  description: null,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};

export const bladeFixture = {
  id: IDS.BLADE_1,
  bladeCatalogId: IDS.BLADE_CAT_1,
  bladeCatalog: bladeCatalogFixture,
  ownerId: IDS.USER_1,
  totalWins: 3,
  totalLosses: 1,
  totalUsage: 4,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};

export const racketFixture = {
  id: IDS.RACKET_1,
  racketCatalogId: IDS.RACKET_CAT_1,
  racketCatalog: racketCatalogFixture,
  ownerId: IDS.USER_1,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};

export const tipFixture = {
  id: IDS.TIP_1,
  tipCatalogId: IDS.TIP_CAT_1,
  tipCatalog: tipCatalogFixture,
  ownerId: IDS.USER_1,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};

export const comboFixture = {
  id: IDS.COMBO_1,
  userId: IDS.USER_1,
  bladeId: IDS.BLADE_1,
  racketId: IDS.RACKET_1,
  tipId: IDS.TIP_1,
  totalWins: 2,
  totalLosses: 1,
  totalUsage: 3,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  blade: bladeFixture,
  racket: racketFixture,
  tip: tipFixture,
  registrationCombos: [],
};

export const tournamentFixture = {
  id: IDS.TOURNAMENT_1,
  name: 'Test Tournament',
  type: TournamentType.ROUND_ROBIN,
  status: TournamentStatus.PENDING,
  config: {},
  createdById: IDS.ADMIN,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  registrations: [],
  matches: [],
  standings: [],
};

export const matchFixture = {
  id: IDS.MATCH_1,
  tournamentId: IDS.TOURNAMENT_1,
  player1Id: IDS.USER_1,
  player2Id: IDS.USER_2,
  player1Score: 0,
  player2Score: 0,
  status: MatchStatus.IN_PROGRESS,
  winnerId: null,
  groupId: null,
  roundNumber: null,
  phase: MatchPhase.GROUP,
  isBye: false,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
  rounds: [],
  tournament: {
    registrations: [
      {
        userId: IDS.USER_1,
        selectedCombos: [{ comboId: IDS.COMBO_1 }],
      },
      {
        userId: IDS.USER_2,
        selectedCombos: [{ comboId: IDS.COMBO_2 }],
      },
    ],
  },
  player1: { username: 'player1' },
  player2: { username: 'player2' },
};

export const roundFixture = {
  id: IDS.ROUND_1,
  matchId: IDS.MATCH_1,
  roundNumber: 1,
  combo1Id: IDS.COMBO_1,
  combo2Id: IDS.COMBO_2,
  result: RoundResult.SPIN,
  points: 1,
  winnerId: IDS.USER_1,
  createdAt: new Date('2026-01-01'),
};

export const badgeFixture = {
  id: IDS.BADGE_1,
  name: 'First Blood',
  description: 'Vinci il tuo primo match',
  imageUrl: null,
  condition: { type: 'firstWin' },
  rewardBadgeId: null,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};

export const missionFixture = {
  id: IDS.MISSION_1,
  name: 'Vincitore giornaliero',
  description: 'Vinci 3 match oggi',
  type: 'DAILY' as const,
  condition: { type: 'matchesWon', target: 3 },
  rewardBadgeId: null,
  isActive: true,
  createdAt: new Date('2026-01-01'),
  updatedAt: new Date('2026-01-01'),
};
