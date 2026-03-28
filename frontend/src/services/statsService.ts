import apiClient from './apiClient';
import { UserStats, BladeStats, ComboStats } from '../types';

export const statsService = {
  async getMyStats(): Promise<UserStats> {
    const { data } = await apiClient.get<UserStats>('/stats/me');
    return data;
  },

  async getMyBladeStats(): Promise<BladeStats[]> {
    const { data } = await apiClient.get<BladeStats[]>('/stats/blades');
    return data;
  },

  async getMyComboStats(): Promise<ComboStats[]> {
    const { data } = await apiClient.get<ComboStats[]>('/stats/combos');
    return data;
  },
};
