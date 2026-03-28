import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faTrophy, faChartBar, faBolt } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { Badge, Card, Spinner, EmptyState, Button, SectionHeader } from '../components/ui';
import { ClassificaTable } from '../components/ClassificaTable';
import { MatchCard } from '../components/MatchCard';
import { tournamentService } from '../services/tournamentService';
import { useAuthContext } from '../context/AuthContext';
import { usePolling } from '../hooks/usePolling';
import { Tournament, StandingEntry, Match } from '../types';
import './TorneoDettaglio.css';

type Tab = 'info' | 'classifica' | 'sfide';

const TABS: { id: Tab; label: string; icon: typeof faTrophy }[] = [
  { id: 'info',       label: 'Info',       icon: faTrophy   },
  { id: 'classifica', label: 'Classifica', icon: faChartBar },
  { id: 'sfide',      label: 'Sfide',      icon: faBolt     },
];

const TYPE_LABEL: Record<string, string> = {
  ROUND_ROBIN:          'Round Robin',
  SINGLE_ELIMINATION:   'Eliminazione Diretta',
  GROUP_STAGE:          'Gironi',
  SWISS:                'Swiss',
};

export function TorneoDettaglioPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthContext();

  const [tab, setTab]             = useState<Tab>('info');
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [standings, setStandings] = useState<StandingEntry[]>([]);
  const [matches, setMatches]     = useState<Match[]>([]);
  const [loading, setLoading]     = useState(true);

  const fetchAll = useCallback(async () => {
    if (!id) return;
    try {
      const [t, s, m] = await Promise.all([
        tournamentService.getById(id),
        tournamentService.getStandings(id),
        tournamentService.getMatches(id),
      ]);
      setTournament(t);
      setStandings(s);
      setMatches(m);
    } catch {
      // polling errors ignored silently
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchAll(); }, [fetchAll]);
  usePolling(fetchAll, { interval: 10_000, immediate: false });

  if (loading) {
    return (
      <PageLayout>
        <div className="torneo-det__loading"><Spinner size="lg" /></div>
      </PageLayout>
    );
  }

  if (!tournament) {
    return (
      <PageLayout>
        <EmptyState title="Torneo non trovato" icon={<FontAwesomeIcon icon={faTrophy} />} />
      </PageLayout>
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
            <Badge variant={
              tournament.status === 'active' ? 'success' :
              tournament.status === 'pending' ? 'warning' : 'neutral'
            }>
              {tournament.status === 'active' ? 'In corso' :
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
              <Card>
                <p className="torneo-det__desc">{tournament.description}</p>
              </Card>
            )}
            {tournament.status === 'pending' && (
              <Button
                fullWidth
                variant="primary"
                onClick={() => navigate(`/tornei/${id}/iscrizione`)}
              >
                Iscriviti al torneo
              </Button>
            )}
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
            {matches.length === 0 ? (
              <EmptyState
                title="Nessuna sfida ancora"
                icon={<FontAwesomeIcon icon={faBolt} />}
              />
            ) : (
              <div className="torneo-det__matches">
                {matches.map((m) => (
                  <MatchCard key={m.id} match={m} currentUserId={user?.id} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </PageLayout>
  );
}
