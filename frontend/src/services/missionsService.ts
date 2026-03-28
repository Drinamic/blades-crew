import apiClient from './apiClient';
import { Mission } from '../types';

export const missionsService = {
  async getMy(): Promise<Mission[]> {
    const { data } = await apiClient.get<Mission[]>('/missions/my');
    return data;
  },

  async getAll(): Promise<Mission[]> {
    const { data } = await apiClient.get<Mission[]>('/missions');
    return data;
  },
};
