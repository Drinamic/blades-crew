// ============================================
// BEYBLADE TOURNAMENT APP — TYPE DEFINITIONS
// ============================================

// --- Auth ---
export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: 'USER' | 'ADMIN' | 'SUPER_ADMIN';
  avatarUrl?: string;
  fcmToken?: string;
  createdAt: string;
}

export interface LoginPayload {
  identifier: string; // username o email
  password: string;
}

export interface RegisterPayload {
  username: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
}

// --- Inventory ---
export type PartType = 'attack' | 'defense' | 'stamina' | 'balance' | 'extreme';

// BladeType mirrors the Prisma BladeType enum (uppercase)
export type BladeType = 'ATTACK' | 'DEFENSE' | 'STAMINA' | 'BALANCE';

// EquipmentType mirrors the Prisma EquipmentType enum (uppercase) — used by Racket and Bit
export type EquipmentType = 'ATTACK' | 'DEFENSE' | 'STAMINA' | 'BALANCE' | 'EXTREME';

// Voce del catalogo globale — fonte di verità per nome, tipo e attributi
export interface BladeCatalog {
  id: string;
  name: string;
  slug: string;
  type: BladeType;
  description?: string;
  weight: number;
  balance: number;
  stamina: number;
  power: number;
  burst: number;
}

// Blade posseduta dall'utente — referenzia il catalogo
export interface Blade {
  id: string;
  bladeCatalogId: string;
  /** Presente quando l'endpoint fa il join col catalogo (inventory API).
   *  Può essere assente in risposte di registrazione torneo senza join profondo. */
  bladeCatalog?: BladeCatalog;
  totalWins: number;
  totalLosses: number;
  totalUsage: number;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface RacketCatalog {
  id: string;
  name: string;
  slug: string;
  type: EquipmentType;
  description?: string;
}

export interface BitCatalog {
  id: string;
  name: string;
  slug: string;
  type: EquipmentType;
  description?: string;
}

// Racket posseduto dall'utente — referenzia il catalogo
export interface Racket {
  id: string;
  racketCatalogId: string;
  /** Presente quando l'endpoint fa il join col catalogo. */
  racketCatalog?: RacketCatalog;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

// Bit posseduto dall'utente — referenzia il catalogo
export interface Bit {
  id: string;
  bitCatalogId: string;
  /** Presente quando l'endpoint fa il join col catalogo. */
  bitCatalog?: BitCatalog;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

// --- Combo ---
export interface Combo {
  id: string;
  name?: string;
  blade: Blade;
  racket: Racket;
  bit: Bit;
  userId: string;
  createdAt: string;
  // Stats
  winRate?: number;
  usageCount?: number;
}

export interface CreateComboPayload {
  bladeId: string;
  racketId: string;
  bitId: string;
  name?: string;
}

// --- Tournament ---
export type TournamentType =
  | 'ROUND_ROBIN'
  | 'SINGLE_ELIMINATION'
  | 'GROUPS_ELIMINATION'
  | 'SWISS';

export type TournamentStatus = 'pending' | 'active' | 'completed';

export interface Tournament {
  id: string;
  name: string;
  type: TournamentType;
  status: TournamentStatus;
  description?: string;
  maxParticipants?: number;
  currentParticipants: number;
  startDate?: string;
  endDate?: string;
  config: TournamentConfig;
  createdAt: string;
}

export interface TournamentConfig {
  numRounds?: number;       // Swiss
  numGroups?: number;       // Group Stage
  qualifiersPerGroup?: number;
  groupSize?: number;
  topCut?: number;          // Swiss top cut
}

// --- Registration ---
export interface TournamentRegistration {
  id: string;
  tournamentId: string;
  userId: string;
  combos: Combo[];
  createdAt: string;
}

export interface RegisterPayloadTournament {
  comboIds: [string, string, string]; // exactly 3
}

// --- Match ---
export type MatchStatus = 'pending' | 'in_progress' | 'completed';

export interface Match {
  id: string;
  tournamentId: string;
  player1: AuthUser;
  player2: AuthUser;
  status: MatchStatus;
  player1Score: number;
  player2Score: number;
  winner?: AuthUser;
  rounds: Round[];
  isBye?: boolean;
  phase?: string;
  roundNumber?: number;
  groupId?: string;
  createdAt: string;
}

// --- Round ---
export type RoundResult = 'SPIN' | 'OVER' | 'BURST' | 'EXTREME';

export const ROUND_POINTS: Record<RoundResult, number> = {
  SPIN: 1,
  OVER: 2,
  BURST: 2,
  EXTREME: 3,
};

export interface Round {
  id: string;
  matchId: string;
  roundNumber: number;
  combo1Id: string;
  combo2Id: string;
  result: RoundResult;
  winnerId: string;
  createdAt: string;
}

export interface SubmitRoundPayload {
  combo1Id: string;
  combo2Id: string;
  result: RoundResult;
  winnerId: string;
}

// --- Standings / Leaderboard ---
export interface StandingEntry {
  id: string;
  /** "MAIN" per tornei senza gironi, "A"/"B"/… per gironi */
  groupId: string;
  user: AuthUser;
  points: number;
  wins: number;
  losses: number;
  pointDiff: number;
}

// --- Statistics ---
export interface UserStats {
  userId: string;
  totalWins: number;
  totalLosses: number;
  tournamentsPlayed: number;
  tournamentsWon: number;
  bestCombo?: Combo;
}

export interface BladeStats {
  blade: Blade;
  wins: number;
  losses: number;
  usageCount: number;
  winRate: number;
}

export interface ComboStats {
  combo: Combo;
  wins: number;
  losses: number;
  usageCount: number;
  winRate: number;
}

// --- API Generic ---
export interface ApiError {
  statusCode: number;
  message: string;
  error?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

// --- Badges ---
export interface AppBadge {
  id: string;
  name: string;
  description: string;
  icon: string;
  condition: string;
  unlockedAt?: string; // present when user has unlocked it
}

export interface UserBadge {
  badge: AppBadge;
  unlockedAt: string;
}

// --- Missions ---
export type MissionStatus = 'active' | 'completed' | 'expired';

export type MissionType = 'DAILY' | 'WEEKLY' | 'TOURNAMENT';

export interface Mission {
  id: string;
  title: string;
  description: string;
  type?: MissionType;
  icon?: string;
  targetValue: number;
  currentValue?: number; // user progress
  status?: MissionStatus;
  reward?: string | null;
  expiresAt?: string | null;
  completedAt?: string | null;
}

// --- Avatars ---

export interface AvatarItem {
  /** ID del record avatar_catalog (per-utente) */
  id: string;
  /** ID della voce nel catalogo globale Avatar */
  avatarId: string;
  /** Nome leggibile (es. "Dragoon") */
  name: string;
  /** Nome file nel bucket MinIO "avatars" (es. "dragoon.jpg") */
  imageKey: string;
  /** URL pubblico MinIO completo */
  url: string;
  unlocked: boolean;
  /** true se questo è l'avatar attualmente equipaggiato */
  equipped: boolean;
  unlockedAt?: string | null;
}

// --- Notifications ---
export type NotificationType = 'challenge' | 'result' | 'badge' | 'mission' | 'info' | 'success' | 'error';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
}
