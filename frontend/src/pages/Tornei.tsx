import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSearch } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { EmptyState, Button } from '../components/ui';
import { TournamentCard } from '../components/TournamentCard';
import { useTournaments } from '../hooks/useTournaments';
import { useAuthContext } from '../context/AuthContext';
import { tournamentService } from '../services/tournamentService';
import { Tournament, TournamentStatus, TournamentRegistration } from '../types';
import './Tornei.css';

const FILTERS: { label: string; value: TournamentStatus | 'all' }[] = [
  { label: 'Tutti',     value: 'all'       },
  { label: 'Attivi',    value: 'active'    },
  { label: 'In Attesa', value: 'pending'   },
  { label: 'Conclusi',  value: 'completed' },
];

const SKELETON_COUNT = 3;

export function TorneiPage() {
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { tournaments, isLoading, error, refetch } = useTournaments();
  const [filter, setFilter] = useState<TournamentStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [registrations, setRegistrations] = useState<TournamentRegistration[]>([]);

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';

  useEffect(() => {
    tournamentService.getMyRegistrations()
      .then(setRegistrations)
      .catch(() => {});
  }, []);

  const registeredIds = new Set(registrations.map((r) => r.tournamentId));

  const filtered = tournaments
    .filter((t) => filter === 'all' || t.status === filter)
    .filter((t) => t.name.toLowerCase().includes(search.toLowerCase()));

  const handleAction = (t: Tournament) => navigate(`/tornei/${t.id}`);

  const renderBody = () => {
    // First load — show skeletons
    if (isLoading && tournaments.length === 0) {
      return (
        <div className="tornei-page__list">
          {Array.from({ length: SKELETON_COUNT }).map((_, i) => (
            <TournamentCardSkeleton key={i} />
          ))}
        </div>
      );
    }

    // Error state
    if (error && tournaments.length === 0) {
      return (
        <EmptyState
          icon="⚠️"
          title="Errore di caricamento"
          description="Impossibile caricare i tornei. Controlla la connessione."
          action={
            <Button variant="secondary" size="sm" onClick={refetch}>
              Riprova
            </Button>
          }
        />
      );
    }

    // Empty (no results at all, or filter/search yields nothing)
    if (filtered.length === 0) {
      const noTournaments = tournaments.length === 0;
      return (
        <EmptyState
          icon="🏆"
          title={noTournaments ? 'Nessun torneo disponibile' : 'Nessun risultato'}
          description={
            noTournaments
              ? 'Non ci sono tornei al momento.'
              : 'Prova a cambiare il filtro o cerca un nome diverso.'
          }
          action={undefined}
        />
      );
    }

    // Populated list
    return (
      <div className="tornei-page__list">
        {filtered.map((t) => (
          <TournamentCard
            key={t.id}
            tournament={t}
            isRegistered={registeredIds.has(t.id)}
            onAction={handleAction}
          />
        ))}
      </div>
    );
  };

  return (
    <PageLayout
      header={
        <TopBar
          title="Tornei"
          showNotifications
          right={
            isAdmin ? (
              <button
                className="tornei-page__new-btn"
                onClick={() => navigate('/tornei/nuovo')}
                aria-label="Crea torneo"
              >
                + Nuovo
              </button>
            ) : undefined
          }
        />
      }
    >
      <div className="tornei-page animate-fade-in">
        {/* Search */}
        <div className="tornei-page__search">
          <FontAwesomeIcon icon={faSearch} className="tornei-page__search-ico" />
          <input
            type="search"
            placeholder="Cerca torneo…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="tornei-page__search-input"
          />
        </div>

        {/* Filter pills */}
        <div className="tornei-page__filters">
          {FILTERS.map(({ label, value }) => (
            <button
              key={value}
              className={`tornei-page__pill ${filter === value ? 'tornei-page__pill--active' : ''}`}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        {renderBody()}
      </div>
    </PageLayout>
  );
}

// ─── Skeleton card ────────────────────────────────────────────────────────────

function TournamentCardSkeleton() {
  return (
    <div className="tournament-card-skeleton" aria-hidden="true">
      <div className="skeleton-row">
        <div className="skeleton skeleton--pill" />
        <div className="skeleton skeleton--pill skeleton--pill-sm" />
      </div>
      <div className="skeleton skeleton--title" />
      <div className="skeleton skeleton--line" />
      <div className="skeleton skeleton--bar" />
      <div className="skeleton skeleton--btn" />
    </div>
  );
}
