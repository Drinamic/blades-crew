import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faTrophy, faChartBar, faBolt } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { Badge, Spinner, EmptyState, SectionHeader } from '../components/ui';
import { ClassificaTable } from '../components/ClassificaTable';
import { MatchList } from '../components/MatchList';
import { TournamentEmptyState } from '../components/TournamentEmptyState';
import { TournamentErrorState } from '../components/TournamentErrorState';
import { TournamentRegistrationSection } from '../components/TournamentRegistrationSection';
import { tournamentService } from '../services/tournamentService';
import { useTournamentMatches } from '../hooks/useTournamentMatches';
import { useGenerateTournament } from '../hooks/useGenerateTournament';
import { useTournamentRegistration } from '../hooks/useTournamentRegistration';
import { useCombos } from '../hooks/useCombos';
import { useAuthContext } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { usePolling } from '../hooks/usePolling';
import { FCM_UPDATE_EVENT } from '../context/FCMContext';
import { Tournament, StandingEntry, Match, Combo } from '../types';
import './TorneoDettaglio.css';

type Tab = 'info' | 'classifica' | 'sfide';

const TABS: { id: Tab; label: string; icon: typeof faTrophy }[] = [
  { id: 'info',       label: 'Info',       icon: faTrophy   },
  { id: 'classifica', label: 'Classifica', icon: faChartBar },
  { id: 'sfide',      label: 'Sfide',      icon: faBolt     },
];

const TYPE_LABEL: Record<string, string> = {
  ROUND_ROBIN:        'Round Robin',
  SINGLE_ELIMINATION: 'Eliminazione Diretta',
  GROUPS_ELIMINATION: 'Gironi',
  SWISS:              'Swiss',
};

export function TournamentsDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { addToast } = useToast();

  const [tab, setTab]               = useState<Tab>('info');
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [standings, setStandings]   = useState<StandingEntry[]>([]);
  const [loadingPage, setLoadingPage] = useState(true);
  const [loadError, setLoadError]     = useState(false);

  const tournamentId = id ?? '';

  const {
    data: matches,
    isLoading: matchesLoading,
    isError: matchesError,
    refetch: refetchMatches,
  } = useTournamentMatches(tournamentId);

  const { generate, isGenerating } = useGenerateTournament(tournamentId);

  const {
    registration,
    isLoading:    regLoading,
    isSubmitting: regSubmitting,
    isError:      regError,
    register,
    unregister,
    refetch:      refetchRegistration,
  } = useTournamentRegistration(tournamentId);

  const { combos: userCombos } = useCombos();

  // Track previous match states to detect real-time changes
  const prevMatchesRef = useRef<Match[]>([]);

  const detectChanges = useCallback(
    (newMatches: Match[]) => {
      const prev = prevMatchesRef.current;
      if (prev.length === 0) {
        prevMatchesRef.current = newMatches;
        return;
      }

      newMatches.forEach((nm) => {
        const pm = prev.find((m) => m.id === nm.id);
        if (!pm) return;

        if (pm.status !== 'completed' && nm.status === 'completed') {
          const winner = nm.winner?.username ?? 'Vincitore sconosciuto';
          addToast('result', 'Sfida completata', `Vincitore: ${winner}`);
        }

        if (nm.rounds.length > pm.rounds.length) {
          addToast('info', 'Nuovo round', `Round ${nm.rounds.length} registrato`);
        }
      });

      prevMatchesRef.current = newMatches;
    },
    [addToast],
  );

  // Detect changes whenever the hook delivers new matches
  useEffect(() => {
    detectChanges(matches);
  }, [matches, detectChanges]);

  const fetchTournamentAndStandings = useCallback(async () => {
    if (!tournamentId) return;
    try {
      const t = await tournamentService.getById(tournamentId);
      setTournament(t);
      setLoadError(false);

      try {
        const s = await tournamentService.getStandings(tournamentId);
        setStandings(s);
      } catch {
        // Standings unavailable (e.g. 404) — not a fatal error
        setStandings([]);
      }
    } catch {
      setLoadError(true);
    } finally {
      setLoadingPage(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    fetchTournamentAndStandings();
  }, [fetchTournamentAndStandings]);

  const refetchAll = useCallback(() => {
    fetchTournamentAndStandings();
    refetchMatches();
    refetchRegistration();
  }, [fetchTournamentAndStandings, refetchMatches, refetchRegistration]);

  usePolling(refetchAll, { interval: 10_000, immediate: false });

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<Record<string, string>>).detail;
      if (!detail.tournamentId || detail.tournamentId === tournamentId) {
        refetchAll();
      }
    };
    window.addEventListener(FCM_UPDATE_EVENT, handler);
    return () => window.removeEventListener(FCM_UPDATE_EVENT, handler);
  }, [tournamentId, refetchAll]);

  // ─── Generate handler: trigger generation then refresh ────────
  const handleGenerate = useCallback(async () => {
    await generate();
    refetchAll();
  }, [generate, refetchAll]);

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  /**
   * Mappa userId → combo[] estratta dalle iscrizioni del torneo.
   * Usata dai MatchCard admin per popolare il selettore combo nel modal round.
   * Il campo `registrations` è incluso nella risposta di getById ma non nel tipo
   * Tournament — è presente a runtime grazie allo spread in normalizeTournament.
   * NOTA: dichiarato PRIMA degli early return per rispettare le Rules of Hooks.
   */
  const playerCombos = useMemo<Record<string, Combo[]>>(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const regs: any[] = (tournament as any)?.registrations ?? [];
    const map: Record<string, Combo[]> = {};
    for (const reg of regs) {
      map[reg.userId] = (reg.selectedCombos ?? []).map((sc: any) => sc.combo as Combo);
    }
    return map;
  }, [tournament]);

  // ─── Loading state ────────────────────────────────────────────
  if (loadingPage) {
    return (
      <PageLayout>
        <div className="torneo-det__loading">
          <Spinner size="lg" />
        </div>
      </PageLayout>
    );
  }

  // ─── Fatal load error ─────────────────────────────────────────
  if (loadError || !tournament) {
    return (
      <PageLayout>
        <EmptyState
          title="Torneo non trovato"
          icon={<FontAwesomeIcon icon={faTrophy} />}
        />
      </PageLayout>
    );
  }

  // ─── Derived state ────────────────────────────────────────────
  const hasParticipants = tournament.currentParticipants > 0;
  const hasMatches      = matches.length > 0;

  // ─── Sfide tab content ────────────────────────────────────────
  function renderSfide() {
    if (matchesLoading) {
      return <div className="torneo-det__loading"><Spinner size="md" /></div>;
    }

    if (matchesError) {
      return (
        <TournamentErrorState
          message="Impossibile caricare le sfide."
          onRetry={refetchMatches}
        />
      );
    }

    if (!hasParticipants) {
      return <TournamentEmptyState variant="no-participants" />;
    }

    if (!hasMatches) {
      return (
        <TournamentEmptyState
          variant="no-matches"
          onAction={isAdmin ? handleGenerate : undefined}
          actionLoading={isGenerating}
        />
      );
    }

    return (
      <MatchList
        matches={matches}
        currentUserId={user?.id}
        isAdmin={isAdmin}
        playerCombos={playerCombos}
        onMatchUpdated={refetchAll}
      />
    );
  }

  return (
    <PageLayout>
      <div className="torneo-det animate-fade-in">
        {/* Back */}
        <button className="torneo-det__back" onClick={() => navigate(-1)}>
          <FontAwesomeIcon icon={faArrowLeft} /> Indietro
        </button>

        {/* Hero */}
        <div className="torneo-det__hero">
          <h1 className="torneo-det__title">{tournament.name}</h1>
          <div className="torneo-det__tags">
            <Badge
              variant={
                tournament.status === 'active'    ? 'success' :
                tournament.status === 'pending'   ? 'warning' : 'neutral'
              }
            >
              {tournament.status === 'active'  ? 'In corso' :
               tournament.status === 'pending' ? 'In attesa' : 'Concluso'}
            </Badge>
            <Badge variant="neutral">{TYPE_LABEL[tournament.type] ?? tournament.type}</Badge>
          </div>
          <p className="torneo-det__pax">
            👥 {tournament.currentParticipants}
            {tournament.maxParticipants ? `/${tournament.maxParticipants}` : ''} partecipanti
          </p>
        </div>

        {/* Tabs */}
        <div className="torneo-det__tabs">
          {TABS.map(({ id: tid, label, icon }) => (
            <button
              key={tid}
              className={`torneo-det__tab ${tab === tid ? 'torneo-det__tab--active' : ''}`}
              onClick={() => setTab(tid)}
            >
              <FontAwesomeIcon icon={icon} />
              {label}
            </button>
          ))}
        </div>

        {/* Tab: Info */}
        {tab === 'info' && (
          <div className="torneo-det__content animate-fade-in">
            {tournament.description && (
              <p className="torneo-det__desc">{tournament.description}</p>
            )}

            {/* Torneo concluso */}
            {tournament.status === 'completed' && (() => {
              const winner = standings.find((s) => s.groupId === 'MAIN') ?? standings[0];
              return (
                <div className="torneo-det__completed-banner">
                  <div className="torneo-det__completed-icon">🏆</div>
                  <div className="torneo-det__completed-body">
                    <p className="torneo-det__completed-label">Torneo concluso</p>
                    {winner && (
                      <p className="torneo-det__completed-winner">
                        Vincitore: <strong>{winner.user.username}</strong>
                      </p>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Torneo in corso — riepilogo rapido */}
            {tournament.status === 'active' && (
              <div className="torneo-det__active-info">
                <div className="torneo-det__active-row">
                  <span className="torneo-det__active-label">Sfide totali</span>
                  <span className="torneo-det__active-value">{matches.length}</span>
                </div>
                <div className="torneo-det__active-row">
                  <span className="torneo-det__active-label">Completate</span>
                  <span className="torneo-det__active-value">
                    {matches.filter((m) => m.status === 'completed').length}
                  </span>
                </div>
                <div className="torneo-det__active-row">
                  <span className="torneo-det__active-label">In corso</span>
                  <span className="torneo-det__active-value">
                    {matches.filter((m) => m.status === 'in_progress').length}
                  </span>
                </div>
                <div className="torneo-det__active-row">
                  <span className="torneo-det__active-label">In attesa</span>
                  <span className="torneo-det__active-value">
                    {matches.filter((m) => m.status === 'pending' && !m.isBye).length}
                  </span>
                </div>
              </div>
            )}

            {/* Registration section — only visible for pending tournaments */}
            <TournamentRegistrationSection
              tournament={tournament}
              registration={registration}
              userCombos={userCombos}
              isLoading={regLoading}
              isSubmitting={regSubmitting}
              isError={regError}
              onRegister={register}
              onUnregister={unregister}
            />
          </div>
        )}

        {/* Tab: Classifica */}
        {tab === 'classifica' && (
          <div className="torneo-det__content animate-fade-in">
            <SectionHeader title="Classifica" />
            {standings.length === 0 ? (
              <EmptyState
                title="Classifica non disponibile"
                description="Il torneo non è ancora iniziato."
                icon={<FontAwesomeIcon icon={faChartBar} />}
              />
            ) : (
              <ClassificaTable standings={standings} currentUserId={user?.id} />
            )}
          </div>
        )}

        {/* Tab: Sfide */}
        {tab === 'sfide' && (
          <div className="torneo-det__content animate-fade-in">
            <SectionHeader title={`Sfide (${matches.length})`} />
            {renderSfide()}
          </div>
        )}
      </div>
    </PageLayout>
  );
}
