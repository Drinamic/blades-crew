import { useState, useEffect, useCallback } from 'react';
import { UserStats, AppBadge, AvatarItem } from '../types';
import { statsService } from '../services/statsService';
import { badgesService } from '../services/badgesService';
import { avatarsService } from '../services/avatarsService';
import { useAuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface UseProfileReturn {
  user: ReturnType<typeof useAuthContext>['user'];
  stats: UserStats | null;
  badges: AppBadge[];
  avatars: AvatarItem[];
  loading: boolean;
  updateAvatar: (avatarName: string) => Promise<void>;
}

export function useProfile(): UseProfileReturn {
  const { user, updateUser } = useAuthContext();
  const { addToast } = useToast();

  const [stats, setStats] = useState<UserStats | null>(null);
  const [badges, setBadges] = useState<AppBadge[]>([]);
  const [avatars, setAvatars] = useState<AvatarItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);

    Promise.all([
      statsService.getMyStats().catch(() => null),
      badgesService.getAll().catch(() => [] as AppBadge[]),
      badgesService.getMy().catch(() => [] as AppBadge[]),
      avatarsService.getMy().catch(() => [] as AvatarItem[]),
    ])
      .then(([s, all, my, avs]) => {
        setStats(s);

        // Merge: per ogni badge del catalogo completo, segna se sbloccato
        const myMap = new Map((my as AppBadge[]).map((b) => [b.id, b]));
        const merged = (all as AppBadge[]).map((b) => myMap.get(b.id) ?? b);
        setBadges(merged);

        setAvatars(avs as AvatarItem[]);
      })
      .finally(() => setLoading(false));
  }, [user]);

  /**
   * Seleziona un avatar sbloccato.
   * Chiama il backend per validare e aggiornare User.avatarUrl,
   * poi aggiorna lo stato globale del profilo.
   */
  const updateAvatar = useCallback(
    async (avatarName: string) => {
      try {
        const { avatarUrl } = await avatarsService.select(avatarName);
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

  return { user, stats, badges, avatars, loading, updateAvatar };
}
