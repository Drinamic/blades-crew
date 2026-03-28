import apiClient from './apiClient';
import { AppBadge } from '../types';

export const badgesService = {
  async getMy(): Promise<AppBadge[]> {
    const { data } = await apiClient.get<AppBadge[]>('/badges/my');
    return data;
  },

  async getAll(): Promise<AppBadge[]> {
    const { data } = await apiClient.get<AppBadge[]>('/badges');
    return data;
  },
};
