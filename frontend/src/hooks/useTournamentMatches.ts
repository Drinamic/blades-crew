import { useState, useCallback, useEffect } from 'react';
import { AxiosError } from 'axios';
import { Match } from '../types';
import { tournamentService } from '../services/tournamentService';

export interface UseTournamentMatchesResult {
  data: Match[];
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  refetch: () => Promise<void>;
}

/**
 * Fetches matches for a tournament.
 *
 * Backend contract:
 *   200 → matches returned as-is
 *   404 → no matches yet; treated as data: [] (not an error)
 *   other → real error; isError set to true
 */
export function useTournamentMatches(tournamentId: string): UseTournamentMatchesResult {
  const [data, setData] = useState<Match[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [error, setError] = useState<unknown>();

  const fetch = useCallback(async () => {
    if (!tournamentId) {
      setIsLoading(false);
      return;
    }

    setIsError(false);
    setError(undefined);

    try {
      const matches = await tournamentService.getMatches(tournamentId);
      setData(matches);
    } catch (err) {
      const status = (err as AxiosError)?.response?.status;
      if (status === 404) {
        // No matches yet — valid state for a newly created tournament
        setData([]);
      } else {
        setIsError(true);
        setError(err);
      }
    } finally {
      setIsLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, isLoading, isError, error, refetch: fetch };
}
