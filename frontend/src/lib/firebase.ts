import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { getMessaging, Messaging, isSupported } from 'firebase/messaging';

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY            ?? '',
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN        ?? '',
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID         ?? '',
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET     ?? '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId:             import.meta.env.VITE_FIREBASE_APP_ID             ?? '',
};

/** Singleton Firebase app */
export const firebaseApp: FirebaseApp =
  getApps().length ? getApp() : initializeApp(firebaseConfig);

/** FCM instance (null se browser non supportato o config mancante) */
let _messaging: Messaging | null = null;

export async function getFirebaseMessaging(): Promise<Messaging | null> {
  if (_messaging) return _messaging;

  const supported = await isSupported().catch(() => false);
  if (!supported) return null;

  const hasConfig = Object.values(firebaseConfig).every(Boolean);
  if (!hasConfig) return null;

  _messaging = getMessaging(firebaseApp);
  return _messaging;
}
