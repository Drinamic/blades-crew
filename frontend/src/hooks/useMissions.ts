import { useState, useCallback, useEffect } from 'react';
import { Mission } from '../types';
import { missionsService } from '../services/missionsService';
import { usePolling } from './usePolling';
import { useAuthContext } from '../context/AuthContext';

export function useMissions(autoRefresh = true) {
  const { user } = useAuthContext();
  const [missions, setMissions] = useState<Mission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!user) return;
    try {
      const data = await missionsService.getMy();
      setMissions(data);
      setError(null);
    } catch {
      setError('Impossibile caricare le missioni.');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) fetch();
  }, [user, fetch]);

  usePolling(fetch, { interval: 10_000, enabled: autoRefresh && !!user, immediate: false });

  return { missions, isLoading, error, refetch: fetch };
}
