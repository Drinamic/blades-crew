import { useState, useCallback } from 'react';
import { Tournament } from '../types';
import { tournamentService } from '../services/tournamentService';

export interface UseGenerateTournamentResult {
  generate: () => Promise<void>;
  isGenerating: boolean;
  isError: boolean;
  result?: Tournament;
}

/**
 * Triggers bracket/schedule generation for a tournament.
 * Requires POST /api/tournaments/:id/generate to be available on the backend.
 */
export function useGenerateTournament(tournamentId: string): UseGenerateTournamentResult {
  const [isGenerating, setIsGenerating] = useState(false);
  const [isError, setIsError] = useState(false);
  const [result, setResult] = useState<Tournament | undefined>();

  const generate = useCallback(async () => {
    setIsGenerating(true);
    setIsError(false);
    try {
      const tournament = await tournamentService.generate(tournamentId);
      setResult(tournament);
    } catch {
      setIsError(true);
    } finally {
      setIsGenerating(false);
    }
  }, [tournamentId]);

  return { generate, isGenerating, isError, result };
}
