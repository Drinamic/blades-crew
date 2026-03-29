import { useState, useCallback, useEffect } from 'react';
import { Tournament } from '../types';
import { tournamentService } from '../services/tournamentService';
import { usePolling } from './usePolling';
import { useAuthContext } from '../context/AuthContext';

export function useTournaments(autoRefresh = true) {
  const { user } = useAuthContext();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetch = useCallback(async () => {
    if (!user) {
      setIsLoading(false);
      return;
    }
    try {
      const data = await tournamentService.getAll();
      setTournaments(data);
      setLastUpdated(new Date());
      setError(null);
    } catch (err: unknown) {
      // 401 is handled globally via auth:expired; skip the error toast for it
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status !== 401) {
        setError('Impossibile caricare i tornei.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  // solo se l'utente è presente
  useEffect(() => {
    fetch();
  }, [fetch]);

  usePolling(fetch, { interval: 10_000, enabled: autoRefresh && !!user });

  return { tournaments, isLoading, error, lastUpdated, refetch: fetch };
}