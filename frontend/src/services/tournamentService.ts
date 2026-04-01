import apiClient from './apiClient';
import {
  Tournament,
  TournamentType,
  TournamentRegistration,
  RegisterPayloadTournament,
  Match,
  StandingEntry,
  SubmitRoundPayload,
  Round,
} from '../types';

export interface CreateTournamentPayload {
  name: string;
  type: TournamentType;
  /** ISO datetime string for the tournament start. Used to compute the registration lock. */
  startDate?: string;
  config?: Record<string, unknown>;
}

interface ListResponse<T> {
  success: boolean;
  data: T[];
  count: number;
}

export const tournamentService = {
  async getAll(): Promise<Tournament[]> {
    try {
      const { data } = await apiClient.get<ListResponse<Tournament>>('/tournaments');
      return data.data ?? [];
    } catch {
      return [];
    }
  },

  async getById(id: string): Promise<Tournament> {
    const { data } = await apiClient.get<Tournament>(`/tournaments/${id}`);
    return data;
  },

  async register(id: string, payload: RegisterPayloadTournament): Promise<TournamentRegistration> {
    const { data } = await apiClient.post<TournamentRegistration>(
      `/tournaments/${id}/register`,
      payload,
    );
    return data;
  },

  async unregister(id: string): Promise<void> {
    await apiClient.delete(`/tournaments/${id}/register`);
  },

  async getStandings(id: string): Promise<StandingEntry[]> {
    const { data } = await apiClient.get<StandingEntry[]>(`/tournaments/${id}/standings`);
    return data;
  },

  async getMatches(id: string): Promise<Match[]> {
    // _skipToast: true — 404 is a valid "no matches yet" response handled by callers
    const { data } = await apiClient.get<Match[]>(`/tournaments/${id}/matches`, {
      _skipToast: true,
    });
    return data;
  },

  async generate(id: string): Promise<Tournament> {
    const { data } = await apiClient.post<Tournament>(`/tournaments/${id}/generate`);
    return data;
  },

  async getMyRegistrations(): Promise<TournamentRegistration[]> {
    try {
      const { data } = await apiClient.get<ListResponse<TournamentRegistration>>('/tournaments/registrations');
      return data.data ?? [];
    } catch {
      return [];
    }
  },

  // ADMIN only
  async create(payload: CreateTournamentPayload): Promise<Tournament> {
    const { data } = await apiClient.post<Tournament>('/tournaments', payload);
    return data;
  },

  async start(id: string): Promise<Tournament> {
    const { data } = await apiClient.post<Tournament>(`/tournaments/${id}/start`);
    return data;
  },
};

export const matchService = {
  async getById(id: string): Promise<Match> {
    const { data } = await apiClient.get<Match>(`/matches/${id}`);
    return data;
  },

  // ADMIN only
  async submitRound(matchId: string, payload: SubmitRoundPayload): Promise<Round> {
    const { data } = await apiClient.post<Round>(`/matches/${matchId}/rounds`, payload);
    return data;
  },
};
