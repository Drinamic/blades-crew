import { useState, useEffect, useCallback } from 'react';
import { UserStats, AppBadge } from '../types';
import { statsService } from '../services/statsService';
import { badgesService } from '../services/badgesService';
import { authService } from '../services/authService';
import { useAuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

interface UseProfileReturn {
  user: ReturnType<typeof useAuthContext>['user'];
  stats: UserStats | null;
  badges: AppBadge[];
  loading: boolean;
  updateAvatar: (avatarUrl: string) => Promise<void>;
}

export function useProfile(): UseProfileReturn {
  const { user, updateUser } = useAuthContext();
  const { addToast } = useToast();

  const [stats, setStats] = useState<UserStats | null>(null);
  const [badges, setBadges] = useState<AppBadge[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);

    Promise.all([
      statsService.getMyStats().catch(() => null),
      badgesService.getAll().catch(() => [] as AppBadge[]),
      badgesService.getMy().catch(() => [] as AppBadge[]),
    ])
      .then(([s, all, my]) => {
        setStats(s);
        // Merge: for each badge in the full catalog, check if user has unlocked it
        const myMap = new Map((my as AppBadge[]).map((b) => [b.id, b]));
        const merged = (all as AppBadge[]).map((b) => myMap.get(b.id) ?? b);
        setBadges(merged);
      })
      .finally(() => setLoading(false));
  }, [user]);

  const updateAvatar = useCallback(
    async (avatarUrl: string) => {
      try {
        const updated = await authService.updateProfile({ avatarUrl });
        updateUser(updated);
        addToast('success', 'Avatar', 'Avatar aggiornato!');
      } catch {
        addToast('error', 'Avatar', "Impossibile aggiornare l'avatar.");
        throw new Error('Avatar update failed');
      }
    },
    [updateUser, addToast],
  );

  return { user, stats, badges, loading, updateAvatar };
}
