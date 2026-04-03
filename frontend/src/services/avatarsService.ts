import apiClient from './apiClient';
import { AvatarItem } from '../types';

export const avatarsService = {
  /** Avatar sbloccati dall'utente con URL MinIO */
  async getMy(): Promise<AvatarItem[]> {
    const { data } = await apiClient.get<AvatarItem[]>('/avatars/my');
    return data;
  },

  /** Imposta l'avatar attivo dell'utente */
  async select(avatarName: string): Promise<{ avatarUrl: string }> {
    const { data } = await apiClient.patch<{ avatarUrl: string }>(
      '/avatars/select',
      { avatarName },
    );
    return data;
  },
};
