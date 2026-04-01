import { renderHook, waitFor } from '@testing-library/react';
import { useTournamentMatches } from '../useTournamentMatches';
import { tournamentService } from '../../services/tournamentService';
import { Match } from '../../types';

vi.mock('../../services/tournamentService', () => ({
  tournamentService: {
    getMatches: vi.fn(),
  },
}));

const mockGetMatches = vi.mocked(tournamentService.getMatches);

// Minimal Match fixture
const makeMatch = (id: string): Match => ({
  id,
  tournamentId: 't1',
  player1: {
    id: 'u1',
    username: 'player1',
    email: 'p1@test.com',
    role: 'USER',
    createdAt: '2026-01-01T00:00:00Z',
  },
  player2: {
    id: 'u2',
    username: 'player2',
    email: 'p2@test.com',
    role: 'USER',
    createdAt: '2026-01-01T00:00:00Z',
  },
  status: 'pending',
  player1Score: 0,
  player2Score: 0,
  rounds: [],
  createdAt: '2026-01-01T00:00:00Z',
});

// Helper to build an Axios-like 404 error
function makeAxiosError(status: number) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    response: { status },
  });
}

describe('useTournamentMatches', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns data on 200', async () => {
    const matches = [makeMatch('m1'), makeMatch('m2')];
    mockGetMatches.mockResolvedValueOnce(matches);

    const { result } = renderHook(() => useTournamentMatches('t1'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual(matches);
    expect(result.current.isError).toBe(false);
    expect(result.current.error).toBeUndefined();
  });

  it('returns data: [] on 404 without setting isError', async () => {
    mockGetMatches.mockRejectedValueOnce(makeAxiosError(404));

    const { result } = renderHook(() => useTournamentMatches('t1'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual([]);
    expect(result.current.isError).toBe(false);
    expect(result.current.error).toBeUndefined();
  });

  it('sets isError on 500', async () => {
    const err = makeAxiosError(500);
    mockGetMatches.mockRejectedValueOnce(err);

    const { result } = renderHook(() => useTournamentMatches('t1'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.data).toEqual([]);
    expect(result.current.isError).toBe(true);
    expect(result.current.error).toBe(err);
  });

  it('sets isError on network failure (no response)', async () => {
    const networkError = new Error('Network Error');
    mockGetMatches.mockRejectedValueOnce(networkError);

    const { result } = renderHook(() => useTournamentMatches('t1'));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.isError).toBe(true);
    expect(result.current.data).toEqual([]);
  });

  it('starts with isLoading: true', () => {
    mockGetMatches.mockResolvedValueOnce([]);

    const { result } = renderHook(() => useTournamentMatches('t1'));

    expect(result.current.isLoading).toBe(true);
  });

  it('does nothing when tournamentId is empty', async () => {
    const { result } = renderHook(() => useTournamentMatches(''));

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockGetMatches).not.toHaveBeenCalled();
    expect(result.current.data).toEqual([]);
    expect(result.current.isError).toBe(false);
  });

  it('clears previous error on successful refetch', async () => {
    const err = makeAxiosError(500);
    mockGetMatches
      .mockRejectedValueOnce(err)
      .mockResolvedValueOnce([makeMatch('m1')]);

    const { result } = renderHook(() => useTournamentMatches('t1'));

    await waitFor(() => expect(result.current.isError).toBe(true));

    await result.current.refetch();

    await waitFor(() => expect(result.current.isError).toBe(false));
    expect(result.current.data).toHaveLength(1);
  });
});
