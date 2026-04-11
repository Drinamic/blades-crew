import { PageLayout } from '../components/layout/PageLayout';
import { TopBar }     from '../components/layout/TopBar';
import { Button, EmptyState, Spinner } from '../components/ui';
import { NotificationItem } from '../components/NotificationItem';
import { useNotifications } from '../hooks/useNotifications';
import './Notifiche.css';

export function NotifichePage() {
  const { notifications, unreadCount, loading, markRead, markAllRead } = useNotifications();

  const unread = notifications.filter((n) => !n.read);

  return (
    <PageLayout header={<TopBar title="Notifiche" />}>
      <div className="notifiche-page animate-fade-in">

        {/* Header row: count + mark-all */}
        {!loading && unread.length > 0 && (
          <div className="notifiche-page__toolbar">
            <span className="notifiche-page__count">
              {unreadCount} non {unreadCount === 1 ? 'letta' : 'lette'}
            </span>
            <Button variant="ghost" size="sm" onClick={markAllRead}>
              Segna tutto come letto
            </Button>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="notifiche-page__loading">
            <Spinner size="md" />
          </div>
        )}

        {/* Empty state */}
        {!loading && unread.length === 0 && (
          <EmptyState
            icon="🔔"
            title="Tutto in pari"
            description="Nessuna notifica non letta."
          />
        )}

        {/* List */}
        {!loading && unread.length > 0 && (
          <div className="notifiche-page__list">
            {unread.map((n) => (
              <NotificationItem key={n.id} notification={n} onMarkRead={markRead} />
            ))}
          </div>
        )}

      </div>
    </PageLayout>
  );
}
