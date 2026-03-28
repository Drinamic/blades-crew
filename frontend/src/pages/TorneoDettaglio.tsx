import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect, useCallback } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft, faTrophy, faUsers, faChartBar, faBolt,
} from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { Badge, Card, Spinner, EmptyState, Button, SectionHeader } from '../components/ui';
import { tournamentService } from '../services/tournamentService';
import { usePolling } from '../hooks/usePolling';
import { Tournament, StandingEntry, Match } from '../types';
import './TorneoDettaglio.css';

type Tab = 'info' | 'classifica' | 'sfide';

const TABS: { id: Tab; label: string; icon: typeof faTrophy }[] = [
  { id: 'info',       label: 'Info',       icon: faTrophy   },
  { id: 'classifica', label: 'Classifica', icon: faChartBar },
  { id: 'sfide',      label: 'Sfide',      icon: faBolt   },
];

const TYPE_LABEL: Record<string, string> = {
  ROUND_ROBIN: 'Round Robin',
  SINGLE_ELIMINATION: 'Eliminazione Diretta',
  GROUP_STAGE: 'Gironi',
  SWISS: 'Swiss',
};

function StandingRow({ entry }: { entry: StandingEntry }) {
  const isTop3 = entry.rank <= 3;
  return (
    <div className={`standing-row ${isTop3 ? 'standing-row--top' : ''}`}>
      <span className="standing-row__rank">
        {entry.rank === 1 ? '🥇' : entry.rank === 2 ? '🥈' : entry.rank === 3 ? '🥉' : `#${entry.rank}`}
      </span>
      <span className="standing-row__name">{entry.user.username}</span>
      <div className="standing-row__stats">
        <span className="standing-row__pts">{entry.points} pt</span>
        <span className="standing-row__record">{entry.wins}V / {entry.losses}S</span>
      </div>
    </div>
  );
}

function MatchRow({ match }: { match: Match }) {
  return (
    <Card className="match-row">
      <div className="match-row__players">
        <span className={`match-row__player ${match.winner?.id === match.player1.id ? 'match-row__player--winner' : ''}`}>
          {match.player1.username}
        </span>
        <div className="match-row__score">
          {match.status === 'completed' ? (
            <>{match.player1Score} — {match.player2Score}</>
          ) : (
            <span className="match-row__vs">VS</span>
          )}
        </div>
        <span className={`match-row__player match-row__player--right ${match.winner?.id === match.player2.id ? 'match-row__player--winner' : ''}`}>
          {match.player2.username}
        </span>
      </div>
    </Card>
  );
}

export function TorneoDettaglioPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('info');
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [standings, setStandings] = useState<StandingEntry[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);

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
      // silently ignore polling errors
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
            <Badge variant={tournament.status === 'active' ? 'success' : tournament.status === 'pending' ? 'warning' : 'neutral'}>
              {tournament.status === 'active' ? 'In corso' : tournament.status === 'pending' ? 'In attesa' : 'Concluso'}
            </Badge>
            <Badge variant="neutral">{TYPE_LABEL[tournament.type] ?? tournament.type}</Badge>
          </div>
          <div className="torneo-det__pax">
            <FontAwesomeIcon icon={faUsers} />
            {tournament.currentParticipants}{tournament.maxParticipants ? `/${tournament.maxParticipants}` : ''} partecipanti
          </div>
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

        {/* Tab content */}
        <div className="torneo-det__content">
          {tab === 'info' && (
            <div className="animate-fade-in">
              {tournament.description && (
                <Card>
                  <p className="torneo-det__desc">{tournament.description}</p>
                </Card>
              )}
              {tournament.status === 'pending' && (
                <Button fullWidth variant="primary" onClick={() => navigate(`/tornei/${id}/iscrizione`)}>
                  Iscriviti al torneo
                </Button>
              )}
            </div>
          )}

          {tab === 'classifica' && (
            <div className="animate-fade-in">
              <SectionHeader title="Classifica" />
              {standings.length === 0 ? (
                <EmptyState title="Classifica non disponibile" description="Il torneo non è ancora iniziato." icon={<FontAwesomeIcon icon={faChartBar} />} />
              ) : (
                <Card>
                  <div className="torneo-det__standings">
                    {standings.map((e) => <StandingRow key={e.user.id} entry={e} />)}
                  </div>
                </Card>
              )}
            </div>
          )}

          {tab === 'sfide' && (
            <div className="animate-fade-in">
              <SectionHeader title="Sfide" />
              {matches.length === 0 ? (
                <EmptyState title="Nessuna sfida ancora" icon={<FontAwesomeIcon icon={faBolt} />} />
              ) : (
                <div className="torneo-det__matches">
                  {matches.map((m) => <MatchRow key={m.id} match={m} />)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </PageLayout>
  );
}
