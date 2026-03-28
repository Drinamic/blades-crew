import apiClient from './apiClient';
import { AppNotification } from '../types';

export const notificationsService = {
  async getMy(): Promise<AppNotification[]> {
    const { data } = await apiClient.get<AppNotification[]>('/notifications');
    return data;
  },

  async markRead(id: string): Promise<void> {
    await apiClient.patch(`/notifications/${id}/read`);
  },

  async markAllRead(): Promise<void> {
    await apiClient.patch('/notifications/read-all');
  },
};
