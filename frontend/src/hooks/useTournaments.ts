import { useState, useCallback } from 'react';
import { Tournament } from '../types';
import { tournamentService } from '../services/tournamentService';
import { usePolling } from './usePolling';

export function useTournaments(autoRefresh = true) {
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetch = useCallback(async () => {
    try {
      const data = await tournamentService.getAll();
      setTournaments(data);
      setLastUpdated(new Date());
      setError(null);
    } catch {
      setError('Impossibile caricare i tornei.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  usePolling(fetch, { interval: 10_000, enabled: autoRefresh });

  return { tournaments, isLoading, error, lastUpdated, refetch: fetch };
}
