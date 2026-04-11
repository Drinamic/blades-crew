// ─── Firebase Messaging Service Worker ───────────────────────────────────────
// Questo SW gestisce le notifiche push in background (quando l'app non è aperta
// o non è in primo piano).
//
// Le variabili VITE_* non sono disponibili nel service worker; il script di
// inizializzazione viene caricato da FCMContext che chiama
// navigator.serviceWorker.register e poi postMessage le config al SW.
// ─────────────────────────────────────────────────────────────────────────────

importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

// Configurazione ricevuta via postMessage dall'app principale
let messaging = null;

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'FIREBASE_CONFIG') {
    const config = event.data.config;
    if (!firebase.apps.length) {
      firebase.initializeApp(config);
    }
    messaging = firebase.messaging();

    // Gestione messaggi in background
    messaging.onBackgroundMessage((payload) => {
      const { title, body } = payload.notification ?? {};
      const notifTitle = title ?? 'Blades Crew';
      const notifBody  = body  ?? '';

      self.registration.showNotification(notifTitle, {
        body: notifBody,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        data: payload.data ?? {},
        vibrate: [200, 100, 200],
      });
    });
  }
});

// Click sulla notifica: porta l'utente alla pagina del torneo/match
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data ?? {};
  let url = '/';

  if (data.tournamentId) {
    url = `/tornei/${data.tournamentId}`;
  }

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.postMessage({ type: 'FCM_NOTIFICATION_CLICK', data });
          return client.focus();
        }
      }
      return clients.openWindow(url);
    }),
  );
});
