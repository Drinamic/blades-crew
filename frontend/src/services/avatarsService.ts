import apiClient from './apiClient';
import { AvatarItem } from '../types';

export const avatarsService = {
  /** Avatar dell'utente (sbloccati e bloccati) con URL MinIO */
  async getMy(): Promise<AvatarItem[]> {
    const { data } = await apiClient.get<AvatarItem[]>('/avatars/my');
    return data;
  },

  /** Imposta l'avatar attivo dell'utente tramite avatarId */
  async select(avatarId: string): Promise<{ avatarUrl: string }> {
    const { data } = await apiClient.patch<{ avatarUrl: string }>(
      '/avatars/select',
      { avatarId },
    );
    return data;
  },
};
