import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faRotate, faArrowsRotate } from '@fortawesome/free-solid-svg-icons';
import { PageLayout } from '../components/layout/PageLayout';
import { TopBar } from '../components/layout/TopBar';
import { SectionHeader, Spinner, EmptyState, Button } from '../components/ui';
import { TournamentCard } from '../components/TournamentCard';
import { useTournaments } from '../hooks/useTournaments';
import { useAuthContext } from '../context/AuthContext';
import { useFCM } from '../context/FCMContext';
import { useSwUpdate } from '../hooks/useSwUpdate';
import { useToast } from '../context/ToastContext';
import { notificationsService } from '../services/notificationsService';
import { AppNotification, Tournament } from '../types';
import './Home.css';

export function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuthContext();
  const { tournaments, isLoading, error, lastUpdated, refetch } = useTournaments();
  const { permissionStatus, requestPermission } = useFCM();

  const { addToast } = useToast();
  const { needRefresh, checkForUpdates, updateNow } = useSwUpdate();
  const [checking, setChecking] = useState(false);

  const [recentNotifs, setRecentNotifs] = useState<AppNotification[]>([]);
  const [notifsLoaded, setNotifsLoaded] = useState(false);

  useEffect(() => {
    notificationsService.getMy().then((notifs) => {
      setRecentNotifs(notifs.slice(0, 5));
    }).finally(() => {
      setNotifsLoaded(true);
    });
  }, []);

  const active  = tournaments.filter((t) => t.status === 'active');
  const pending = tournaments.filter((t) => t.status === 'pending');

  const handleAction = (t: Tournament) => navigate(`/tornei/${t.id}`);

  const handleCheckUpdate = async () => {
    setChecking(true);
    const result = await checkForUpdates();
    setChecking(false);
    if (result === 'current') {
      addToast('success', 'Aggiornamenti', 'App aggiornata alla versione più recente.');
    } else if (result === 'offline') {
      addToast('info', 'Offline', 'Connettiti a Internet per verificare gli aggiornamenti.');
    }
    // 'updated': needRefresh diventa true → il banner appare automaticamente
  };

  return (
    <PageLayout header={
      <TopBar
        title="Blades Crew"
        subtitle={
          lastUpdated
            ? `Aggiornato ${lastUpdated.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`
            : undefined
        }
        showNotifications
        unreadCount={recentNotifs.filter((n) => !n.read).length}
      />
    }>
      <div className="home-page animate-fade-in">
        {/* Greeting */}
        <div className="home-page__greeting">
          <p className="home-page__hello">Ciao,</p>
          <h2 className="home-page__username">{user?.username ?? 'Beyblade!'}</h2>
        </div>

        {/* Error */}
        {error && (
          <div className="home-page__error">
            <p>{error}</p>
            <Button variant="ghost" size="sm" onClick={refetch}>
              <FontAwesomeIcon icon={faRotate} /> Riprova
            </Button>
          </div>
        )}

        {/* Loading */}
        {isLoading && !tournaments.length && (
          <div className="home-page__loading"><Spinner size="lg" /></div>
        )}

        {/* Banner permesso notifiche */}
        {permissionStatus === 'idle' && (
          <div className="home-page__push-banner">
            <span>🔔 Vuoi ricevere notifiche push per sfide e badge?</span>
            <Button variant="primary" size="sm" onClick={requestPermission}>
              Attiva
            </Button>
          </div>
        )}

        {/* Banner nuova versione disponibile */}
        {needRefresh && (
          <div className="home-page__update-banner">
            <span>🚀 Nuova versione disponibile</span>
            <Button variant="primary" size="sm" onClick={updateNow}>
              Aggiorna ora
            </Button>
          </div>
        )}

        {/* Notifiche recenti */}
        {notifsLoaded && (
          <section>
            <SectionHeader title="🔔 Notifiche recenti" />
            {recentNotifs.length === 0 ? (
              <EmptyState
                icon="🔔"
                title="Nessun dato disponibile"
                description="Le notifiche sui tuoi match e badge appariranno qui."
              />
            ) : (
              <div className="home-page__notifs">
                {recentNotifs.map((n) => (
                  <div
                    key={n.id}
                    className={`home-notif home-notif--${n.type} ${!n.read ? 'home-notif--unread' : ''}`}
                  >
                    <span className="home-notif__title">{n.title}</span>
                    <span className="home-notif__message">{n.message}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Tornei attivi */}
        {active.length > 0 && (
          <section>
            <SectionHeader title="🔥 Tornei Attivi" />
            <div className="home-page__grid">
              {active.map((t) => (
                <TournamentCard key={t.id} tournament={t} onAction={handleAction} />
              ))}
            </div>
          </section>
        )}

        {/* In arrivo */}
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
                <TournamentCard key={t.id} tournament={t} onAction={handleAction} />
              ))}
            </div>
          </section>
        )}

        {/* Empty */}
        {!isLoading && !active.length && !pending.length && (
          <EmptyState
            icon="🏆"
            title="Nessun torneo disponibile"
            description="Torna più tardi per vedere i prossimi tornei."
          />
        )}

        {/* Controlla aggiornamenti */}
        <button
          className="home-page__update-check"
          onClick={handleCheckUpdate}
          disabled={checking}
          aria-label="Controlla aggiornamenti app"
        >
          <FontAwesomeIcon
            icon={faArrowsRotate}
            className={checking ? 'home-page__update-check-spin' : ''}
          />
          {checking ? 'Verifica in corso…' : 'Controlla aggiornamenti'}
        </button>
      </div>
    </PageLayout>
  );
}
