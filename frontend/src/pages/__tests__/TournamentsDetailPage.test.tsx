import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { TournamentsDetailPage } from '../TournamentsDetailPage';
import { tournamentService } from '../../services/tournamentService';
import { useTournamentMatches } from '../../hooks/useTournamentMatches';
import { useGenerateTournament } from '../../hooks/useGenerateTournament';
import { Tournament, Match, StandingEntry } from '../../types';

// ─── Module mocks ──────────────────────────────────────────────
vi.mock('../../services/tournamentService', () => ({
  tournamentService: {
    getById: vi.fn(),
    getStandings: vi.fn(),
  },
}));

vi.mock('../../hooks/useTournamentMatches');
vi.mock('../../hooks/useGenerateTournament');

vi.mock('../../context/AuthContext', () => ({
  useAuthContext: () => ({ user: { id: 'u1', username: 'tester' } }),
}));

vi.mock('../../context/ToastContext', () => ({
  useToast: () => ({ addToast: vi.fn() }),
}));

vi.mock('../../context/FCMContext', () => ({
  FCM_UPDATE_EVENT: 'fcm_update',
}));

vi.mock('../../hooks/usePolling', () => ({
  usePolling: vi.fn(),
}));

vi.mock('../../components/layout/PageLayout', () => ({
  PageLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('../../components/ClassificaTable', () => ({
  ClassificaTable: () => <div data-testid="classifica-table" />,
}));

// ─── Fixtures ─────────────────────────────────────────────────
const baseTournament: Tournament = {
  id: 't1',
  name: 'Test Tournament',
  type: 'ROUND_ROBIN',
  status: 'pending',
  currentParticipants: 0,
  config: {},
  createdAt: '2026-01-01T00:00:00Z',
};

const makeMatch = (id: string): Match => ({
  id,
  tournamentId: 't1',
  player1: { id: 'u1', username: 'p1', email: 'p1@t.com', role: 'USER', createdAt: '' },
  player2: { id: 'u2', username: 'p2', email: 'p2@t.com', role: 'USER', createdAt: '' },
  status: 'pending',
  player1Score: 0,
  player2Score: 0,
  rounds: [],
  createdAt: '2026-01-01T00:00:00Z',
});

const noStandings: StandingEntry[] = [];

// ─── Helpers ──────────────────────────────────────────────────
function mockMatches(overrides: Partial<ReturnType<typeof useTournamentMatches>>) {
  vi.mocked(useTournamentMatches).mockReturnValue({
    data: [],
    isLoading: false,
    isError: false,
    error: undefined,
    refetch: vi.fn(),
    ...overrides,
  });
}

function mockGenerate() {
  vi.mocked(useGenerateTournament).mockReturnValue({
    generate: vi.fn(),
    isGenerating: false,
    isError: false,
    result: undefined,
  });
}

function renderPage(tournamentId = 't1') {
  return render(
    <MemoryRouter initialEntries={[`/tornei/${tournamentId}`]}>
      <Routes>
        <Route path="/tornei/:id" element={<TournamentsDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

// ─── Tests ────────────────────────────────────────────────────
describe('TournamentsDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(tournamentService.getStandings).mockRejectedValue({ response: { status: 404 } });
    mockGenerate();
  });

  describe('loading state', () => {
    it('shows spinner while tournament is loading', () => {
      vi.mocked(tournamentService.getById).mockResolvedValue(baseTournament);
      mockMatches({ isLoading: true });

      renderPage();

      expect(screen.getByRole('status')).toBeInTheDocument(); // Spinner
    });
  });

  describe('no participants state', () => {
    beforeEach(() => {
      vi.mocked(tournamentService.getById).mockResolvedValue({
        ...baseTournament,
        currentParticipants: 0,
      });
      mockMatches({ data: [] });
    });

    it('renders "Nessun partecipante" on the Sfide tab', async () => {
      renderPage();

      await waitFor(() => expect(screen.getByText('Test Tournament')).toBeInTheDocument());

      screen.getByText('Sfide').click();

      await waitFor(() =>
        expect(screen.getByText('Nessun partecipante')).toBeInTheDocument(),
      );
    });

    it('does NOT show "Aggiungi partecipanti" CTA (no onAction provided)', async () => {
      renderPage();

      await waitFor(() => screen.getByText('Test Tournament'));
      screen.getByText('Sfide').click();

      await waitFor(() => screen.getByText('Nessun partecipante'));
      expect(screen.queryByRole('button', { name: /aggiungi partecipanti/i })).not.toBeInTheDocument();
    });
  });

  describe('participants but no matches state', () => {
    beforeEach(() => {
      vi.mocked(tournamentService.getById).mockResolvedValue({
        ...baseTournament,
        currentParticipants: 4,
      });
      mockMatches({ data: [] });
    });

    it('renders "Match non ancora generati"', async () => {
      renderPage();

      await waitFor(() => screen.getByText('Test Tournament'));
      screen.getByText('Sfide').click();

      await waitFor(() =>
        expect(screen.getByText('Match non ancora generati')).toBeInTheDocument(),
      );
    });

    it('shows "Genera torneo" CTA', async () => {
      renderPage();

      await waitFor(() => screen.getByText('Test Tournament'));
      screen.getByText('Sfide').click();

      await waitFor(() =>
        expect(screen.getByRole('button', { name: /genera torneo/i })).toBeInTheDocument(),
      );
    });
  });

  describe('matches present state', () => {
    beforeEach(() => {
      vi.mocked(tournamentService.getById).mockResolvedValue({
        ...baseTournament,
        currentParticipants: 4,
        status: 'active',
      });
      mockMatches({ data: [makeMatch('m1'), makeMatch('m2')] });
    });

    it('renders match cards when matches exist', async () => {
      renderPage();

      await waitFor(() => screen.getByText('Test Tournament'));
      screen.getByText('Sfide').click();

      // MatchCard renders player names
      await waitFor(() => expect(screen.getAllByText(/p1|p2/i).length).toBeGreaterThan(0));
    });

    it('shows the correct match count in the section header', async () => {
      renderPage();

      await waitFor(() => screen.getByText('Test Tournament'));
      screen.getByText('Sfide').click();

      await waitFor(() => expect(screen.getByText('Sfide (2)')).toBeInTheDocument());
    });
  });

  describe('error state', () => {
    beforeEach(() => {
      vi.mocked(tournamentService.getById).mockResolvedValue({
        ...baseTournament,
        currentParticipants: 2,
      });
    });

    it('renders error state when matches hook reports an error', async () => {
      mockMatches({ isError: true });

      renderPage();

      await waitFor(() => screen.getByText('Test Tournament'));
      screen.getByText('Sfide').click();

      await waitFor(() =>
        expect(screen.getByText(/impossibile caricare le sfide/i)).toBeInTheDocument(),
      );
    });

    it('renders error state without crashing', async () => {
      mockMatches({ isError: true, data: [] });

      expect(() => {
        renderPage();
      }).not.toThrow();
    });

    it('shows "Torneo non trovato" when tournament load fails', async () => {
      vi.mocked(tournamentService.getById).mockRejectedValue(new Error('not found'));
      mockMatches({ data: [] });

      renderPage();

      await waitFor(() =>
        expect(screen.getByText('Torneo non trovato')).toBeInTheDocument(),
      );
    });
  });

  describe('classifica tab', () => {
    it('shows empty state when no standings', async () => {
      vi.mocked(tournamentService.getById).mockResolvedValue(baseTournament);
      vi.mocked(tournamentService.getStandings).mockResolvedValue(noStandings);
      mockMatches({ data: [] });

      renderPage();

      await waitFor(() => screen.getByText('Test Tournament'));
      screen.getByText('Classifica').click();

      await waitFor(() =>
        expect(screen.getByText('Classifica non disponibile')).toBeInTheDocument(),
      );
    });

    it('renders ClassificaTable when standings exist', async () => {
      const standings: StandingEntry[] = [
        {
          id: 'se1',
          groupId: 'MAIN',
          user: { id: 'u1', username: 'p1', email: 'p1@t.com', role: 'USER', createdAt: '' },
          points: 10,
          wins: 5,
          losses: 0,
          pointDiff: 15,
        },
      ];
      vi.mocked(tournamentService.getById).mockResolvedValue({
        ...baseTournament,
        status: 'active',
      });
      vi.mocked(tournamentService.getStandings).mockResolvedValue(standings);
      mockMatches({ data: [] });

      renderPage();

      await waitFor(() => screen.getByText('Test Tournament'));
      screen.getByText('Classifica').click();

      await waitFor(() =>
        expect(screen.getByTestId('classifica-table')).toBeInTheDocument(),
      );
    });
  });
});
