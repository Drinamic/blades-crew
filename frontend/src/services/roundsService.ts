import apiClient from './apiClient';
import { Round, SubmitRoundPayload } from '../types';

export const roundsService = {
  async getByMatch(matchId: string): Promise<Round[]> {
    const { data } = await apiClient.get<Round[]>(`/matches/${matchId}/rounds`);
    return data;
  },

  // ADMIN only
  async submit(matchId: string, payload: SubmitRoundPayload): Promise<Round> {
    const { data } = await apiClient.post<Round>(`/matches/${matchId}/rounds`, payload);
    return data;
  },
};
