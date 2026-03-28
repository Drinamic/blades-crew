import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faTrophy, faRotate } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { Card, Badge, SectionHeader, Spinner, EmptyState, Button } from '../components/ui';
import { useTournaments } from '../hooks/useTournaments';
import { useAuthContext } from '../context/AuthContext';
import { Tournament, TournamentStatus } from '../types';
import './Home.css';

const STATUS_LABEL: Record<TournamentStatus, string> = {
  pending: 'In attesa',
  active: 'In corso',
  completed: 'Concluso',
};

const STATUS_VARIANT: Record<TournamentStatus, 'warning' | 'success' | 'neutral'> = {
  pending: 'warning',
  active: 'success',
  completed: 'neutral',
};

const TYPE_LABEL: Record<string, string> = {
  ROUND_ROBIN: 'Round Robin',
  SINGLE_ELIMINATION: 'Eliminazione Diretta',
  GROUP_STAGE: 'Gironi',
  SWISS: 'Swiss',
};

function TournamentCard({ tournament, onClick }: { tournament: Tournament; onClick: () => void }) {
  return (
    <Card className="tournament-card" onClick={onClick} glow="primary">
      <div className="tournament-card__top">
        <div className="tournament-card__icon">
          <FontAwesomeIcon icon={faTrophy} />
        </div>
        <Badge variant={STATUS_VARIANT[tournament.status]}>
          {STATUS_LABEL[tournament.status]}
        </Badge>
      </div>

      <h3 className="tournament-card__name">{tournament.name}</h3>
      <p className="tournament-card__type">{TYPE_LABEL[tournament.type] ?? tournament.type}</p>

      <div className="tournament-card__meta">
        <span className="tournament-card__participants">
          {tournament.currentParticipants}
          {tournament.maxParticipants ? ` / ${tournament.maxParticipants}` : ''} partecipanti
        </span>
      </div>
    </Card>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { tournaments, isLoading, error, lastUpdated, refetch } = useTournaments();

  const active = tournaments.filter((t) => t.status === 'active');
  const pending = tournaments.filter((t) => t.status === 'pending');

  return (
    <PageLayout header={
      <TopBar
        title="Labyrinth Crew"
        subtitle={lastUpdated ? `Aggiornato ${lastUpdated.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : undefined}
        showNotifications
      />
    }>
      <div className="home-page animate-fade-in">
        {/* Greeting */}
        <div className="home-page__greeting">
          <p className="home-page__hello">Ciao,</p>
          <h2 className="home-page__username">{user?.username ?? 'Beyblade!'}</h2>
        </div>

        {/* Error state */}
        {error && (
          <div className="home-page__error">
            <p>{error}</p>
            <Button variant="ghost" size="sm" onClick={refetch}>
              <FontAwesomeIcon icon={faRotate} /> Riprova
            </Button>
          </div>
        )}

        {/* Loading state */}
        {isLoading && !tournaments.length && (
          <div className="home-page__loading">
            <Spinner size="lg" />
          </div>
        )}

        {/* Active tournaments */}
        {active.length > 0 && (
          <section>
            <SectionHeader title="🔥 Tornei Attivi" />
            <div className="home-page__grid">
              {active.map((t) => (
                <TournamentCard key={t.id} tournament={t} onClick={() => navigate(`/tornei/${t.id}`)} />
              ))}
            </div>
          </section>
        )}

        {/* Pending tournaments */}
        {pending.length > 0 && (
          <section>
            <SectionHeader
              title="📋 In Arrivo"
              action={
                <Button variant="ghost" size="sm" onClick={() => navigate('/tornei')}>
                  Tutti
                </Button>
              }
            />
            <div className="home-page__grid">
              {pending.slice(0, 3).map((t) => (
                <TournamentCard key={t.id} tournament={t} onClick={() => navigate(`/tornei/${t.id}`)} />
              ))}
            </div>
          </section>
        )}

        {/* Empty state */}
        {!isLoading && !active.length && !pending.length && (
          <EmptyState
            icon={<FontAwesomeIcon icon={faTrophy} />}
            title="Nessun torneo disponibile"
            description="Torna più tardi per vedere i prossimi tornei."
          />
        )}
      </div>
    </PageLayout>
  );
}
