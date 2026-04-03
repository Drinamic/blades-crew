import { useState, useCallback, useEffect, useRef } from 'react';
import { AuthUser, LoginPayload, RegisterPayload } from '../types';
import { authService } from '../services/authService';

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

function buildInitialState(): AuthState {
  const hasToken = authService.isAuthenticated();
  const storedUser = authService.getStoredUser();
  return {
    user: storedUser,
    isAuthenticated: hasToken,
    // If we have a token but no cached user we must hydrate → show loading
    isLoading: hasToken && !storedUser,
    error: null,
  };
}

export function useAuth() {
  const [state, setState] = useState<AuthState>(buildInitialState);
  const hydratedRef = useRef(false);

  const setError = (error: string | null) =>
    setState((s) => ({ ...s, error, isLoading: false }));

  // ── Hydrate user from token on first mount ───────────────────────────────
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    if (!authService.isAuthenticated()) return;
    if (authService.getStoredUser()) return; // already have user in cache

    setState((s) => ({ ...s, isLoading: true }));

    authService
      .me()
      .then((user) => {
        authService.saveUser(user);
        setState({ user, isAuthenticated: true, isLoading: false, error: null });
      })
      .catch((err: unknown) => {
        // Only force logout on 401 (truly invalid/expired token).
        // Network errors (timeout, 5xx) keep the session alive so the user
        // isn't logged out just because the server is temporarily unreachable.
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 401) {
          authService.logout();
          setState({ user: null, isAuthenticated: false, isLoading: false, error: null });
        } else {
          // Transient error – keep the token, mark loading done, let the
          // user continue. The next successful API call will re-populate state.
          setState((s) => ({ ...s, isLoading: false }));
        }
      });
  }, []);

  // ── Listen for token expiry events from the Axios interceptor ───────────
  useEffect(() => {
    const handleExpired = () => {
      setState({ user: null, isAuthenticated: false, isLoading: false, error: null });
    };
    window.addEventListener('auth:expired', handleExpired);
    return () => window.removeEventListener('auth:expired', handleExpired);
  }, []);

  // ── Login ────────────────────────────────────────────────────────────────
  const login = useCallback(async (payload: LoginPayload) => {
    setState((s) => ({ ...s, isLoading: true, error: null }));
    try {
      const res = await authService.login(payload);
      authService.saveToken(res.accessToken);
      // Backend only returns the token — fetch the full user object
      const user = await authService.me();
      authService.saveUser(user);
      setState({ user, isAuthenticated: true, isLoading: false, error: null });
    } catch {
      setError('Credenziali non valide. Riprova.');
    }
  }, []);

  // ── Register ─────────────────────────────────────────────────────────────
  const register = useCallback(async (payload: RegisterPayload) => {
    setState((s) => ({ ...s, isLoading: true, error: null }));
    try {
      const res = await authService.register(payload);
      authService.saveToken(res.accessToken);
      const user = await authService.me();
      authService.saveUser(user);
      setState({ user, isAuthenticated: true, isLoading: false, error: null });
    } catch {
      setError('Registrazione fallita. Username o email già in uso.');
    }
  }, []);

  // ── Logout ───────────────────────────────────────────────────────────────
  const logout = useCallback(() => {
    authService.logout();
    setState({ user: null, isAuthenticated: false, isLoading: false, error: null });
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const updateUser = useCallback((user: AuthUser) => {
    authService.saveUser(user);
    setState((s) => ({ ...s, user }));
  }, []);

  return { ...state, login, register, logout, clearError, updateUser };
}
