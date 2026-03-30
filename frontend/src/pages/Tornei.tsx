import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faSearch } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { EmptyState, Spinner } from '../components/ui';
import { TournamentCard } from '../components/TournamentCard';
import { useTournaments } from '../hooks/useTournaments';
import { tournamentService } from '../services/tournamentService';
import { Tournament, TournamentStatus, TournamentRegistration } from '../types';
import './Tornei.css';

const FILTERS: { label: string; value: TournamentStatus | 'all' }[] = [
  { label: 'Tutti',     value: 'all'       },
  { label: 'Attivi',    value: 'active'    },
  { label: 'In Attesa', value: 'pending'   },
  { label: 'Conclusi',  value: 'completed' },
];

export function TorneiPage() {
  const navigate = useNavigate();
  const { tournaments, isLoading } = useTournaments();
  const [filter, setFilter] = useState<TournamentStatus | 'all'>('all');
  const [search, setSearch] = useState('');
  const [registrations, setRegistrations] = useState<TournamentRegistration[]>([]);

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

  return (
    <PageLayout header={<TopBar title="Tornei" showNotifications />}>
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

        {/* List */}
        {isLoading && !tournaments.length ? (
          <div className="tornei-page__loading"><Spinner size="lg" /></div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="🏆"
            title="Nessun dato disponibile"
            description={
              tournaments.length === 0
                ? 'Nessun torneo disponibile al momento.'
                : 'Prova a cambiare il filtro o cerca un nome diverso.'
            }
          />
        ) : (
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
        )}
      </div>
    </PageLayout>
  );
}
