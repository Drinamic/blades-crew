import { getToken, onMessage, Unsubscribe } from 'firebase/messaging';
import { getFirebaseMessaging } from '../lib/firebase';
import apiClient from './apiClient';

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY ?? '';

export type FcmMessageHandler = (payload: FcmPayload) => void;

export interface FcmPayload {
  type: 'round_added' | 'match_completed' | 'badge_unlocked' | string;
  title: string;
  body: string;
  data: Record<string, string>;
}

/**
 * Richiede il permesso notifiche e restituisce il token FCM.
 * Torna null se FCM non è supportato, il permesso viene negato,
 * o la configurazione Firebase è assente.
 */
export async function requestFcmPermission(): Promise<string | null> {
  if (!('Notification' in window)) return null;

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return null;

  const messaging = await getFirebaseMessaging();
  if (!messaging) return null;

  // Registra il service worker FCM
  let swReg: ServiceWorkerRegistration | undefined;
  if ('serviceWorker' in navigator) {
    swReg = await navigator.serviceWorker
      .register('/firebase-messaging-sw.js', { scope: '/' })
      .catch(() => undefined);

    // Passa la config Firebase al SW (non ha accesso alle env vars)
    if (swReg?.active) {
      swReg.active.postMessage({
        type: 'FIREBASE_CONFIG',
        config: {
          apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
          authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
          projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
          storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
          messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
          appId:             import.meta.env.VITE_FIREBASE_APP_ID,
        },
      });
    }
  }

  try {
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: swReg,
    });
    return token ?? null;
  } catch {
    return null;
  }
}

/**
 * Salva il token FCM sul backend (PATCH /users/me).
 * Silenzioso su errore per non bloccare l'avvio.
 */
export async function registerFcmToken(token: string): Promise<void> {
  await apiClient.patch('/users/me', { fcmToken: token }).catch(() => undefined);
}

/**
 * Sottoscrive i messaggi FCM in foreground.
 * Restituisce l'unsubscribe function (compatibile con useEffect cleanup).
 */
export async function subscribeFcmMessages(
  handler: FcmMessageHandler,
): Promise<Unsubscribe | null> {
  const messaging = await getFirebaseMessaging();
  if (!messaging) return null;

  return onMessage(messaging, (payload) => {
    handler({
      type: payload.data?.type ?? '',
      title: payload.notification?.title ?? 'Blades Crew',
      body:  payload.notification?.body  ?? '',
      data:  (payload.data as Record<string, string>) ?? {},
    });
  });
}
