import { useState, useCallback } from 'react';
import { notificationsService } from '../services/notificationsService';
import { AppNotification } from '../types';
import { usePolling } from './usePolling';

export interface UseNotificationsReturn {
  notifications: AppNotification[];
  unreadCount: number;
  loading: boolean;
  /** Call this directly from Firebase / WebSocket message handlers */
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
}

export function useNotifications(pollInterval = 30_000): UseNotificationsReturn {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await notificationsService.getMy();
      setNotifications(data);
    } finally {
      setLoading(false);
    }
  }, []);

  // Polls every 30 s by default; replace with Firebase/WS in the future
  usePolling(refresh, { interval: pollInterval });

  const markRead = useCallback(async (id: string) => {
    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
    await notificationsService.markRead(id).catch(() => {
      // Roll back on failure
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: false } : n)),
      );
    });
  }, []);

  const markAllRead = useCallback(async () => {
    const snapshot = notifications;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await notificationsService.markAllRead().catch(() => setNotifications(snapshot));
  }, [notifications]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return { notifications, unreadCount, loading, refresh, markRead, markAllRead };
}
