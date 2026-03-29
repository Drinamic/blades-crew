import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';

/**
 * NotificationsService — invio notifiche push via Firebase Cloud Messaging.
 *
 * Viene iniettato da RoundsService e BadgeEngineService per notificare
 * i giocatori di eventi rilevanti (round inserito, match concluso, badge sbloccato).
 *
 * Se le credenziali Firebase non sono configurate, il servizio opera in
 * modalità "silent" loggando un warning senza lanciare eccezioni.
 */
@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsService.name);
  private enabled = false;

  constructor(private readonly config: ConfigService) {}

  onModuleInit(): void {
    const projectId   = this.config.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.config.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey  = this.config.get<string>('FIREBASE_PRIVATE_KEY');

    if (!projectId || !clientEmail || !privateKey) {
      this.logger.warn(
        'Firebase non configurato: variabili FIREBASE_PROJECT_ID / FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY mancanti. ' +
        'Le notifiche push sono disabilitate.',
      );
      return;
    }

    // Inizializza solo una volta (guard per hot-reload in dev)
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          // Escape per la chiave privata multi-linea passata come env var
          privateKey: privateKey.replace(/\\n/g, '\n'),
        }),
      });
    }

    this.enabled = true;
    this.logger.log('Firebase Admin SDK inizializzato — push notifications attive.');
  }

  // ─── Metodi pubblici ───────────────────────────────────────────────────────

  /**
   * Notifica: nuovo round inserito in un match.
   * Inviata al giocatore coinvolto nel match.
   */
  async sendRoundAdded(
    fcmToken: string,
    roundNumber: number,
    matchId: string,
  ): Promise<void> {
    await this.send(fcmToken, {
      title: `Round ${roundNumber} registrato`,
      body: 'Un nuovo round è stato inserito nella tua sfida.',
      data: { type: 'round_added', matchId },
    });
  }

  /**
   * Notifica: match completato con risultato finale.
   * Inviata a entrambi i giocatori.
   */
  async sendMatchCompleted(
    fcmToken: string,
    winnerUsername: string,
    tournamentId: string,
    matchId: string,
  ): Promise<void> {
    await this.send(fcmToken, {
      title: 'Sfida completata',
      body: `Vincitore: ${winnerUsername}`,
      data: { type: 'match_completed', tournamentId, matchId },
    });
  }

  /**
   * Notifica: badge sbloccato.
   * Inviata all'utente che ha ottenuto il badge.
   */
  async sendBadgeUnlocked(
    fcmToken: string,
    badgeName: string,
  ): Promise<void> {
    await this.send(fcmToken, {
      title: 'Badge sbloccato!',
      body: `Hai ottenuto il badge "${badgeName}"`,
      data: { type: 'badge_unlocked', badgeName },
    });
  }

  // ─── Utility privata ──────────────────────────────────────────────────────

  private async send(
    token: string,
    notification: { title: string; body: string; data?: Record<string, string> },
  ): Promise<void> {
    if (!this.enabled) return;

    try {
      await admin.messaging().send({
        token,
        notification: {
          title: notification.title,
          body: notification.body,
        },
        data: notification.data ?? {},
        webpush: {
          notification: {
            title: notification.title,
            body: notification.body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
          },
          fcmOptions: {
            link: '/',
          },
        },
      });
    } catch (err: unknown) {
      // Token non valido o scaduto: non loggare come errore critico
      const code = (err as { code?: string }).code;
      if (code === 'messaging/invalid-registration-token' ||
          code === 'messaging/registration-token-not-registered') {
        this.logger.debug(`FCM token non valido (${code}) — skip.`);
      } else {
        this.logger.warn(`Errore invio notifica FCM: ${err}`);
      }
    }
  }
}
