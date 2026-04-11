import { useEffect, useRef, useState } from 'react';
import { AppNotification, NotificationType } from '../../types';
import './NotificationToast.css';

interface NotificationToastProps {
  notification: AppNotification;
  onDismiss: (id: string) => void;
  duration?: number; // ms, default 4000
}

const TYPE_ICON: Record<NotificationType, string> = {
  challenge: '⚔️',
  result: '🏁',
  badge: '🏅',
  mission: '🎯',
  info: 'ℹ️',
  success: '✅',
  error: '❌',
};

export function NotificationToast({
  notification,
  onDismiss,
  duration = 2000,
}: NotificationToastProps) {
  const [visible, setVisible] = useState(true);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    timerRef.current = setTimeout(() => {
      setVisible(false);
      setTimeout(() => onDismiss(notification.id), 300);
    }, duration);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [notification.id, duration, onDismiss]);

  const handleDismiss = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setVisible(false);
    setTimeout(() => onDismiss(notification.id), 300);
  };

  return (
    <div
      className={`notif-toast notif-toast--${notification.type} ${visible ? 'notif-toast--visible' : 'notif-toast--hidden'}`}
      role="alert"
      aria-live="polite"
    >
      <span className="notif-toast__icon">{TYPE_ICON[notification.type]}</span>
      <div className="notif-toast__body">
        <p className="notif-toast__title">{notification.title}</p>
        <p className="notif-toast__message">{notification.message}</p>
      </div>
      <button
        className="notif-toast__close"
        onClick={handleDismiss}
        aria-label="Chiudi notifica"
      >
        ✕
      </button>
    </div>
  );
}

// ─── Container for stacking multiple toasts ────────────────────

interface NotificationToastContainerProps {
  notifications: AppNotification[];
  onDismiss: (id: string) => void;
}

export function NotificationToastContainer({
  notifications,
  onDismiss,
}: NotificationToastContainerProps) {
  if (notifications.length === 0) return null;

  return (
    <div className="notif-container">
      {notifications.map((n) => (
        <NotificationToast key={n.id} notification={n} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
