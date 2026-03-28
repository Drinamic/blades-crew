import apiClient from './apiClient';
import {
  Tournament,
  TournamentRegistration,
  RegisterPayloadTournament,
  Match,
  StandingEntry,
  SubmitRoundPayload,
  Round,
} from '../types';

export const tournamentService = {
  async getAll(): Promise<Tournament[]> {
    const { data } = await apiClient.get<Tournament[]>('/tournaments');
    return data;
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
    const { data } = await apiClient.get<Match[]>(`/tournaments/${id}/matches`);
    return data;
  },

  async getMyRegistrations(): Promise<TournamentRegistration[]> {
    const { data } = await apiClient.get<TournamentRegistration[]>('/tournaments/registrations');
    return data;
  },

  // ADMIN only
  async create(payload: Partial<Tournament>): Promise<Tournament> {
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
