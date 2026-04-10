import apiClient from './apiClient';
import {
  Tournament,
  TournamentStatus,
  TournamentType,
  TournamentRegistration,
  RegisterPayloadTournament,
  Match,
  MatchStatus,
  Combo,
  StandingEntry,
  SubmitRoundPayload,
} from '../types';

export interface SimpleUser {
  id: string;
  username: string;
}

export interface CreateTournamentPayload {
  name: string;
  type: TournamentType;
  config?: Record<string, unknown>;
  startDate?: string;
  isPrivate?: boolean;
  invitedUserIds?: string[];
}

interface ListResponse<T> {
  success: boolean;
  data: T[];
  count: number;
}

// ─── Normalizers: map backend (uppercase enums, pivot tables) → frontend types ─

function normalizeStatus(s: string): TournamentStatus {
  return s.toLowerCase() as TournamentStatus;
}

function normalizeMatchStatus(s: string): MatchStatus {
  return s.toLowerCase() as MatchStatus;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeTournament(raw: any): Tournament {
  return {
    ...raw,
    status: normalizeStatus(raw.status),
    // findAll returns _count.registrations; findById returns registrations[]
    currentParticipants:
      raw.currentParticipants ??
      raw.registrations?.length ??
      raw._count?.registrations ??
      0,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeMatch(raw: any): Match {
  return { ...raw, status: normalizeMatchStatus(raw.status) };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeRegistration(raw: any): TournamentRegistration {
  const combos: Combo[] = (raw.selectedCombos ?? []).map(
    (sc: { combo: Combo }) => sc.combo,
  );
  return {
    id:           raw.id,
    tournamentId: raw.tournamentId,
    userId:       raw.userId,
    createdAt:    raw.createdAt,
    combos,
  };
}

// ─────────────────────────────────────────────────────────────────────────────

export const tournamentService = {
  async getAll(): Promise<Tournament[]> {
    try {
      const { data } = await apiClient.get<ListResponse<unknown>>('/tournaments');
      return (data.data ?? []).map(normalizeTournament);
    } catch {
      return [];
    }
  },

  async getById(id: string): Promise<Tournament> {
    const { data } = await apiClient.get<unknown>(`/tournaments/${id}`);
    return normalizeTournament(data);
  },

  async register(id: string, payload: RegisterPayloadTournament): Promise<TournamentRegistration> {
    const { data } = await apiClient.post<unknown>(
      `/tournaments/${id}/register`,
      payload,
    );
    return normalizeRegistration(data);
  },

  async unregister(id: string): Promise<void> {
    await apiClient.delete(`/tournaments/${id}/register`);
  },

  async getStandings(id: string): Promise<StandingEntry[]> {
    const { data } = await apiClient.get<StandingEntry[]>(`/tournaments/${id}/standings`);
    return data;
  },

  async getMatches(id: string): Promise<Match[]> {
    const { data } = await apiClient.get<unknown[]>(`/tournaments/${id}/matches`);
    return data.map(normalizeMatch);
  },

  async generate(id: string): Promise<Tournament> {
    const { data } = await apiClient.post<unknown>(`/tournaments/${id}/start`);
    return normalizeTournament(data);
  },

  async getMyRegistrations(): Promise<TournamentRegistration[]> {
    try {
      const { data } = await apiClient.get<ListResponse<unknown>>('/tournaments/registrations');
      return (data.data ?? []).map(normalizeRegistration);
    } catch {
      return [];
    }
  },

  // ADMIN only
  async create(payload: CreateTournamentPayload): Promise<Tournament> {
    const { data } = await apiClient.post<unknown>('/tournaments', payload);
    return normalizeTournament(data);
  },

  async start(id: string): Promise<Tournament> {
    const { data } = await apiClient.post<unknown>(`/tournaments/${id}/start`);
    return normalizeTournament(data);
  },

  async getSimpleUsers(name?: string): Promise<SimpleUser[]> {
    const params = name ? { name } : {};
    const { data } = await apiClient.get<SimpleUser[]>('/users/simple', { params });
    return data;
  },
};

export const matchService = {
  async getById(id: string): Promise<Match> {
    const { data } = await apiClient.get<unknown>(`/matches/${id}`);
    return normalizeMatch(data);
  },

  // ADMIN only
  async openMatch(matchId: string): Promise<Match> {
    const { data } = await apiClient.post<unknown>(`/matches/${matchId}/open`);
    return normalizeMatch(data);
  },

  // ADMIN only
  async submitRound(matchId: string, payload: SubmitRoundPayload): Promise<Match> {
    const { data } = await apiClient.post<unknown>(`/matches/${matchId}/rounds`, payload);
    return normalizeMatch(data);
  },

  // ADMIN only — rimuove l'ultimo round inserito
  async deleteLastRound(matchId: string): Promise<Match> {
    const { data } = await apiClient.delete<unknown>(`/matches/${matchId}/rounds/last`);
    return normalizeMatch(data);
  },
};
