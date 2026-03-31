import apiClient from './apiClient';
import { Combo, CreateComboPayload } from '../types';

export const comboService = {
  async create(payload: CreateComboPayload): Promise<Combo> {
    const { data } = await apiClient.post<Combo>('/combos', payload);
    return data;
  },

  async getMy(): Promise<Combo[]> {
    const { data } = await apiClient.get<Combo[]>('/combos/my');
    return data;
  },

  async getById(id: string): Promise<Combo> {
    const { data } = await apiClient.get<Combo>(`/combos/${id}`);
    return data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/combos/${id}`);
  },
};
