import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from 'react';
import {
  requestFcmPermission,
  registerFcmToken,
  subscribeFcmMessages,
  FcmPayload,
} from '../services/fcmService';
import { useToast } from './ToastContext';
import { useAuthContext } from './AuthContext';
import { NotificationType } from '../types';

// Evento DOM custom emesso sui messaggi FCM: le pagine possono
// ascoltarlo per triggerare un refresh immediato dei dati.
export const FCM_UPDATE_EVENT = 'fcm:data-update';

export type FcmPermissionStatus = 'idle' | 'granted' | 'denied' | 'unsupported';

interface FCMContextValue {
  permissionStatus: FcmPermissionStatus;
  requestPermission: () => Promise<void>;
}

const FCMContext = createContext<FCMContextValue | null>(null);

// Mappa tipo notifica FCM → tipo toast
function toToastType(fcmType: string): NotificationType {
  if (fcmType === 'match_completed') return 'result';
  if (fcmType === 'badge_unlocked')  return 'badge';
  return 'info';
}

export function FCMProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuthContext();
  const { addToast } = useToast();

  const [permissionStatus, setPermissionStatus] =
    useState<FcmPermissionStatus>('idle');

  const unsubRef = useRef<(() => void) | null>(null);

  // Inizializza FCM solo quando l'utente è autenticato
  useEffect(() => {
    if (!isAuthenticated) return;

    // Determina lo stato corrente del permesso senza richiederlo
    if (!('Notification' in window)) {
      setPermissionStatus('unsupported');
      return;
    }

    const current = Notification.permission;
    if (current === 'granted') {
      setPermissionStatus('granted');
      initFcm();
    } else if (current === 'denied') {
      setPermissionStatus('denied');
    }
    // 'default' → resta 'idle', l'utente dovrà fare tap sul banner

    return () => {
      unsubRef.current?.();
      unsubRef.current = null;
    };
  }, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Richiede il permesso e inizializza FCM */
  async function requestPermission(): Promise<void> {
    if (permissionStatus === 'granted' || permissionStatus === 'unsupported') return;

    const token = await requestFcmPermission();

    if (!token) {
      setPermissionStatus(
        Notification.permission === 'denied' ? 'denied' : 'unsupported',
      );
      return;
    }

    setPermissionStatus('granted');
    await registerFcmToken(token);
    await startListening();
  }

  /** Richiede token silenziosamente (quando permesso già concesso) */
  async function initFcm(): Promise<void> {
    const token = await requestFcmPermission();
    if (token) {
      await registerFcmToken(token);
    }
    await startListening();
  }

  /** Sottoscrive i messaggi foreground FCM */
  async function startListening(): Promise<void> {
    unsubRef.current?.();

    const unsub = await subscribeFcmMessages(handleFcmMessage);
    if (unsub) unsubRef.current = unsub;
  }

  /** Handler messaggi FCM in foreground → toast + evento DOM */
  function handleFcmMessage(payload: FcmPayload): void {
    addToast(toToastType(payload.type), payload.title, payload.body);

    // Dispatcha evento DOM per refresh automatico delle pagine interessate
    window.dispatchEvent(
      new CustomEvent(FCM_UPDATE_EVENT, { detail: payload.data }),
    );
  }

  return (
    <FCMContext.Provider value={{ permissionStatus, requestPermission }}>
      {children}
    </FCMContext.Provider>
  );
}

export function useFCM(): FCMContextValue {
  const ctx = useContext(FCMContext);
  if (!ctx) throw new Error('useFCM must be used within FCMProvider');
  return ctx;
}
