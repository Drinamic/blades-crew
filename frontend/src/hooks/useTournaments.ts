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
    if (!user) return; // ❌ evita chiamate senza utente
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
  }, [user]);

  // solo se l'utente è presente
  useEffect(() => {
    if (user) fetch();
  }, [user, fetch]);

  usePolling(fetch, { interval: 10_000, enabled: autoRefresh && !!user });

  return { tournaments, isLoading, error, lastUpdated, refetch: fetch };
}