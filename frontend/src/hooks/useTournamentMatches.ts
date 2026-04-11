import { useState, useCallback, useEffect } from 'react';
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
 * Backend returns 200 with an empty array when no matches have been generated yet.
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
      setIsError(true);
      setError(err);
    } finally {
      setIsLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, isLoading, isError, error, refetch: fetch };
}
