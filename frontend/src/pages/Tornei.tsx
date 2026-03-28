import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrophy, faSearch } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { Badge, Card, EmptyState, Spinner } from '../components/ui';
import { useTournaments } from '../hooks/useTournaments';
import { Tournament, TournamentStatus } from '../types';
import './Tornei.css';

const FILTERS: { label: string; value: TournamentStatus | 'all' }[] = [
  { label: 'Tutti',     value: 'all'      },
  { label: 'Attivi',    value: 'active'   },
  { label: 'In Attesa', value: 'pending'  },
  { label: 'Conclusi',  value: 'completed'},
];

const STATUS_VARIANT: Record<TournamentStatus, 'warning' | 'success' | 'neutral'> = {
  pending: 'warning',
  active: 'success',
  completed: 'neutral',
};

const STATUS_LABEL: Record<TournamentStatus, string> = {
  pending: 'In attesa',
  active: 'In corso',
  completed: 'Concluso',
};

const TYPE_LABEL: Record<string, string> = {
  ROUND_ROBIN: 'Round Robin',
  SINGLE_ELIMINATION: 'Eliminazione Diretta',
  GROUP_STAGE: 'Gironi',
  SWISS: 'Swiss',
};

function TournamentRow({ t, onClick }: { t: Tournament; onClick: () => void }) {
  return (
    <Card className="tournament-row" onClick={onClick} glow="primary">
      <div className="tournament-row__left">
        <div className="tournament-row__ico">
          <FontAwesomeIcon icon={faTrophy} />
        </div>
        <div>
          <p className="tournament-row__name">{t.name}</p>
          <p className="tournament-row__type">{TYPE_LABEL[t.type] ?? t.type}</p>
        </div>
      </div>
      <div className="tournament-row__right">
        <Badge variant={STATUS_VARIANT[t.status]}>{STATUS_LABEL[t.status]}</Badge>
        <p className="tournament-row__pax">
          {t.currentParticipants}{t.maxParticipants ? `/${t.maxParticipants}` : ''}
        </p>
      </div>
    </Card>
  );
}

export function TorneiPage() {
  const navigate = useNavigate();
  const { tournaments, isLoading } = useTournaments();
  const [filter, setFilter] = useState<TournamentStatus | 'all'>('all');
  const [search, setSearch] = useState('');

  const filtered = tournaments
    .filter((t) => filter === 'all' || t.status === filter)
    .filter((t) => t.name.toLowerCase().includes(search.toLowerCase()));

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
            icon={<FontAwesomeIcon icon={faTrophy} />}
            title="Nessun torneo trovato"
            description="Prova a cambiare il filtro o cerca un nome diverso."
          />
        ) : (
          <div className="tornei-page__list">
            {filtered.map((t) => (
              <TournamentRow key={t.id} t={t} onClick={() => navigate(`/tornei/${t.id}`)} />
            ))}
          </div>
        )}
      </div>
    </PageLayout>
  );
}
