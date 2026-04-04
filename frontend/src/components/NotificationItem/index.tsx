import { AppNotification, NotificationType } from '../../types';
import './NotificationItem.css';

const TYPE_ICON: Record<NotificationType, string> = {
  challenge: '⚔️',
  result:    '🏆',
  badge:     '🏅',
  mission:   '🎯',
  info:      'ℹ️',
  success:   '✅',
  error:     '❌',
};

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);
  const days  = Math.floor(diff / 86_400_000);
  if (mins  <  1) return 'Adesso';
  if (mins  < 60) return `${mins} min fa`;
  if (hours < 24) return `${hours} ${hours === 1 ? 'ora' : 'ore'} fa`;
  return `${days} ${days === 1 ? 'giorno' : 'giorni'} fa`;
}

interface NotificationItemProps {
  notification: AppNotification;
  onMarkRead: (id: string) => void;
}

export function NotificationItem({ notification, onMarkRead }: NotificationItemProps) {
  const { id, type, title, message, createdAt, read } = notification;
  const icon = TYPE_ICON[type] ?? 'ℹ️';

  const handleClick = () => {
    if (!read) onMarkRead(id);
  };

  return (
    <div
      className={`notif-item ${!read ? 'notif-item--unread' : ''}`}
      onClick={handleClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && handleClick()}
      aria-label={`${title} — ${read ? 'letta' : 'non letta'}`}
    >
      <div className="notif-item__icon" aria-hidden="true">{icon}</div>

      <div className="notif-item__body">
        <div className="notif-item__header">
          <span className="notif-item__title">{title}</span>
          <span className="notif-item__time">{relativeTime(createdAt)}</span>
        </div>
        <p className="notif-item__message">{message}</p>
      </div>

      {!read && <span className="notif-item__dot" aria-label="Non letta" />}
    </div>
  );
}
