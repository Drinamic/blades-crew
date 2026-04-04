import { PageLayout } from '../components/layout/PageLayout';
import { TopBar }     from '../components/layout/TopBar';
import { Button, EmptyState, Spinner } from '../components/ui';
import { NotificationItem } from '../components/NotificationItem';
import { useNotifications } from '../hooks/useNotifications';
import './Notifiche.css';

export function NotifichePage() {
  const { notifications, unreadCount, loading, markRead, markAllRead } = useNotifications();

  return (
    <PageLayout header={<TopBar title="Notifiche" />}>
      <div className="notifiche-page animate-fade-in">

        {/* Header row: count + mark-all */}
        {!loading && notifications.length > 0 && (
          <div className="notifiche-page__toolbar">
            <span className="notifiche-page__count">
              {unreadCount > 0
                ? `${unreadCount} non ${unreadCount === 1 ? 'letta' : 'lette'}`
                : 'Tutte lette'}
            </span>
            {unreadCount > 0 && (
              <Button variant="ghost" size="sm" onClick={markAllRead}>
                Segna tutto come letto
              </Button>
            )}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="notifiche-page__loading">
            <Spinner size="md" />
          </div>
        )}

        {/* Empty state */}
        {!loading && notifications.length === 0 && (
          <EmptyState
            icon="🔔"
            title="Nessuna notifica"
            description="Le notifiche di match, risultati e badge appariranno qui."
          />
        )}

        {/* List */}
        {!loading && notifications.length > 0 && (
          <div className="notifiche-page__list">
            {notifications.map((n) => (
              <NotificationItem key={n.id} notification={n} onMarkRead={markRead} />
            ))}
          </div>
        )}

      </div>
    </PageLayout>
  );
}
