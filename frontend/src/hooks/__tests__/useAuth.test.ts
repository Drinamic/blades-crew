import { renderHook, act, waitFor } from '@testing-library/react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { useAuth } from '../useAuth';
import { authService } from '../../services/authService';

// ── Mock authService so tests don't hit the network ──────────────────────────
vi.mock('../../services/authService', () => ({
  authService: {
    isAuthenticated: vi.fn(() => false),
    getStoredUser:   vi.fn(() => null),
    me:              vi.fn(),
    login:           vi.fn(),
    register:        vi.fn(),
    saveToken:       vi.fn(),
    saveUser:        vi.fn(),
    logout:          vi.fn(),
  },
}));

const mockAuth = authService as {
  isAuthenticated: ReturnType<typeof vi.fn>;
  getStoredUser:   ReturnType<typeof vi.fn>;
  me:              ReturnType<typeof vi.fn>;
  login:           ReturnType<typeof vi.fn>;
  register:        ReturnType<typeof vi.fn>;
  saveToken:       ReturnType<typeof vi.fn>;
  saveUser:        ReturnType<typeof vi.fn>;
  logout:          ReturnType<typeof vi.fn>;
};

const fakeUser = { id: 'u1', username: 'alice', email: 'alice@test.com', role: 'USER' as const, createdAt: '2026-01-01' };

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.isAuthenticated.mockReturnValue(false);
  mockAuth.getStoredUser.mockReturnValue(null);
});

afterEach(() => {
  // Clean up any auth:expired listeners
  vi.restoreAllMocks();
});

describe('useAuth — initial state', () => {
  it('starts unauthenticated when no token in storage', () => {
    const { result } = renderHook(() => useAuth());
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('starts authenticated with cached user when both token and user are stored', () => {
    mockAuth.isAuthenticated.mockReturnValue(true);
    mockAuth.getStoredUser.mockReturnValue(fakeUser);

    const { result } = renderHook(() => useAuth());
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.user).toEqual(fakeUser);
    expect(result.current.isLoading).toBe(false);
  });

  it('shows loading when token exists but no cached user (needs hydration)', () => {
    mockAuth.isAuthenticated.mockReturnValue(true);
    mockAuth.getStoredUser.mockReturnValue(null);
    mockAuth.me.mockResolvedValue(fakeUser);

    const { result } = renderHook(() => useAuth());
    expect(result.current.isLoading).toBe(true);
    expect(result.current.isAuthenticated).toBe(true);
  });
});

describe('useAuth — hydration', () => {
  it('populates user after successful me() call', async () => {
    mockAuth.isAuthenticated.mockReturnValue(true);
    mockAuth.getStoredUser.mockReturnValue(null);
    mockAuth.me.mockResolvedValue(fakeUser);

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.user).toEqual(fakeUser);
    expect(result.current.isAuthenticated).toBe(true);
  });

  it('logs out on 401 during hydration', async () => {
    mockAuth.isAuthenticated.mockReturnValue(true);
    mockAuth.getStoredUser.mockReturnValue(null);
    mockAuth.me.mockRejectedValue({ response: { status: 401 } });

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockAuth.logout).toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
  });

  it('does NOT logout on network error during hydration', async () => {
    mockAuth.isAuthenticated.mockReturnValue(true);
    mockAuth.getStoredUser.mockReturnValue(null);
    mockAuth.me.mockRejectedValue(new Error('Network Error')); // no response.status

    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockAuth.logout).not.toHaveBeenCalled();
    expect(result.current.isAuthenticated).toBe(true);
  });
});

describe('useAuth — login', () => {
  it('sets user and isAuthenticated after successful login', async () => {
    mockAuth.login.mockResolvedValue({ accessToken: 'eyJ.test.token' });
    mockAuth.me.mockResolvedValue(fakeUser);

    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await result.current.login({ identifier: 'alice', password: 'pass' });
    });

    expect(mockAuth.saveToken).toHaveBeenCalledWith('eyJ.test.token');
    expect(mockAuth.saveUser).toHaveBeenCalledWith(fakeUser);
    expect(result.current.user).toEqual(fakeUser);
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.isLoading).toBe(false);
  });

  it('sets error on failed login', async () => {
    mockAuth.login.mockRejectedValue(new Error('401'));

    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await result.current.login({ identifier: 'bad', password: 'wrong' });
    });

    expect(result.current.error).toMatch(/credenziali/i);
    expect(result.current.isAuthenticated).toBe(false);
  });
});

describe('useAuth — logout', () => {
  it('clears state on logout', async () => {
    mockAuth.isAuthenticated.mockReturnValue(true);
    mockAuth.getStoredUser.mockReturnValue(fakeUser);

    const { result } = renderHook(() => useAuth());
    act(() => {
      result.current.logout();
    });

    expect(mockAuth.logout).toHaveBeenCalled();
    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });
});

describe('useAuth — auth:expired event', () => {
  it('clears state when auth:expired event is dispatched', async () => {
    mockAuth.isAuthenticated.mockReturnValue(true);
    mockAuth.getStoredUser.mockReturnValue(fakeUser);

    const { result } = renderHook(() => useAuth());
    expect(result.current.isAuthenticated).toBe(true);

    act(() => {
      window.dispatchEvent(new CustomEvent('auth:expired'));
    });

    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.user).toBeNull();
  });
});
