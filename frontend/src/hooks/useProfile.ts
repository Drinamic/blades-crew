import { useState, useEffect, useCallback } from 'react';
import { UserStats, AvatarItem } from '../types';
import { statsService } from '../services/statsService';
import { avatarsService } from '../services/avatarsService';
import { useAuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface UseProfileReturn {
  user: ReturnType<typeof useAuthContext>['user'];
  stats: UserStats | null;
  avatars: AvatarItem[];
  loading: boolean;
  updateAvatar: (avatarId: string) => Promise<void>;
  refreshAvatars: () => Promise<void>;
}

export function useProfile(): UseProfileReturn {
  const { user, updateUser } = useAuthContext();
  const { addToast } = useToast();

  const [stats, setStats] = useState<UserStats | null>(null);
  const [avatars, setAvatars] = useState<AvatarItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);

    Promise.all([
      statsService.getMyStats().catch(() => null),
      avatarsService.getMy().catch(() => [] as AvatarItem[]),
    ])
      .then(([s, avs]) => {
        setStats(s);
        setAvatars(avs as AvatarItem[]);
      })
      .finally(() => setLoading(false));
  }, [user]);

  /**
   * Seleziona un avatar sbloccato.
   * Chiama il backend per validare e aggiornare User.avatarUrl,
   * poi aggiorna lo stato globale del profilo.
   */
  const refreshAvatars = useCallback(async () => {
    const avs = await avatarsService.getMy().catch(() => [] as AvatarItem[]);
    setAvatars(avs);
  }, []);

  const updateAvatar = useCallback(
    async (avatarId: string) => {
      try {
        const { avatarUrl } = await avatarsService.select(avatarId);
        if (user) {
          updateUser({ ...user, avatarUrl });
        }
        addToast('success', 'Avatar', 'Avatar aggiornato!');
      } catch {
        addToast('error', 'Avatar', "Impossibile aggiornare l'avatar.");
        throw new Error('Avatar update failed');
      }
    },
    [user, updateUser, addToast],
  );

  return { user, stats, avatars, loading, updateAvatar, refreshAvatars };
}
