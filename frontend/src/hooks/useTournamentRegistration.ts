import { useState, useCallback, useEffect } from 'react';
import { TournamentRegistration } from '../types';
import { tournamentService } from '../services/tournamentService';

export interface UseTournamentRegistrationResult {
  registration: TournamentRegistration | null;
  isRegistered: boolean;
  isLoading: boolean;
  isSubmitting: boolean;
  isError: boolean;
  register: (comboIds: [string, string, string]) => Promise<void>;
  unregister: () => Promise<void>;
  refetch: () => Promise<void>;
}

/**
 * Manages the current user's registration state for a single tournament.
 *
 * - Fetches all of the user's registrations and filters by tournamentId.
 * - Exposes register / unregister actions.
 * - isSubmitting prevents double-submission.
 */
export function useTournamentRegistration(
  tournamentId: string,
): UseTournamentRegistrationResult {
  const [registration, setRegistration] = useState<TournamentRegistration | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isError, setIsError] = useState(false);

  const fetchRegistration = useCallback(async () => {
    if (!tournamentId) {
      setIsLoading(false);
      return;
    }
    setIsError(false);
    try {
      const all = await tournamentService.getMyRegistrations();
      const found = all.find((r) => r.tournamentId === tournamentId) ?? null;
      setRegistration(found);
    } catch {
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    fetchRegistration();
  }, [fetchRegistration]);

  const register = useCallback(
    async (comboIds: [string, string, string]) => {
      setIsSubmitting(true);
      try {
        const reg = await tournamentService.register(tournamentId, { comboIds });
        setRegistration(reg);
      } finally {
        setIsSubmitting(false);
      }
    },
    [tournamentId],
  );

  const unregister = useCallback(async () => {
    setIsSubmitting(true);
    try {
      await tournamentService.unregister(tournamentId);
      setRegistration(null);
    } finally {
      setIsSubmitting(false);
    }
  }, [tournamentId]);

  return {
    registration,
    isRegistered: registration !== null,
    isLoading,
    isSubmitting,
    isError,
    register,
    unregister,
    refetch: fetchRegistration,
  };
}
