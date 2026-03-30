import apiClient from './apiClient';
import { AppNotification } from '../types';

interface ListResponse<T> {
  success: boolean;
  data: T[];
  count: number;
}

export const notificationsService = {
  async getMy(): Promise<AppNotification[]> {
    try {
      const { data } = await apiClient.get<ListResponse<AppNotification>>('/notifications');
      return data.data ?? [];
    } catch {
      return [];
    }
  },

  async markRead(id: string): Promise<void> {
    await apiClient.patch(`/notifications/${id}/read`);
  },

  async markAllRead(): Promise<void> {
    await apiClient.patch('/notifications/read-all');
  },
};
