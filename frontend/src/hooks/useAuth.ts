import { useState, useCallback, useEffect } from 'react';
import { AuthUser, LoginPayload, RegisterPayload } from '../types';
import { authService } from '../services/authService';

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    user: authService.getStoredUser(),
    isAuthenticated: authService.isAuthenticated(),
    isLoading: false,
    error: null,
  });

  const setError = (error: string | null) =>
    setState((s) => ({ ...s, error, isLoading: false }));

  const login = useCallback(async (payload: LoginPayload) => {
    setState((s) => ({ ...s, isLoading: true, error: null }));
    try {
      const res = await authService.login(payload);
      authService.saveToken(res.access_token);
      authService.saveUser(res.user);
      setState({ user: res.user, isAuthenticated: true, isLoading: false, error: null });
    } catch {
      setError('Credenziali non valide. Riprova.');
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    setState((s) => ({ ...s, isLoading: true, error: null }));
    try {
      const res = await authService.register(payload);
      authService.saveToken(res.access_token);
      authService.saveUser(res.user);
      setState({ user: res.user, isAuthenticated: true, isLoading: false, error: null });
    } catch {
      setError('Registrazione fallita. Username o email già in uso.');
    }
  }, []);

  const logout = useCallback(() => {
    authService.logout();
    setState({ user: null, isAuthenticated: false, isLoading: false, error: null });
  }, []);

  const clearError = useCallback(() => setError(null), []);

  // Hydrate from token on mount
  useEffect(() => {
    if (authService.isAuthenticated() && !state.user) {
      authService.me().then((user) => {
        authService.saveUser(user);
        setState((s) => ({ ...s, user, isAuthenticated: true }));
      }).catch(() => {
        authService.logout();
        setState((s) => ({ ...s, user: null, isAuthenticated: false }));
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { ...state, login, register, logout, clearError };
}
