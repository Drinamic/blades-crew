import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NotificationType } from '@prisma/client';
import * as admin from 'firebase-admin';
import { PrismaService } from '../prisma/prisma.service';

/**
 * NotificationsService — notifiche in-app (DB) + push via Firebase Cloud Messaging.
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
  private fcmEnabled = false;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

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

    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId,
          clientEmail,
          privateKey: privateKey.replace(/\\n/g, '\n'),
        }),
      });
    }

    this.fcmEnabled = true;
    this.logger.log('Firebase Admin SDK inizializzato — push notifications attive.');
  }

  // ─── In-app notifications (DB) ────────────────────────────────────────────

  /** Crea una notifica in-app salvata su DB */
  async create(
    userId: string,
    type: NotificationType,
    title: string,
    message: string,
  ) {
    return this.prisma.notification.create({
      data: { userId, type, title, message },
    });
  }

  /** Recupera tutte le notifiche dell'utente, più recenti prima */
  async findMy(userId: string) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Segna una singola notifica come letta (solo se appartiene all'utente) */
  async markRead(userId: string, id: string) {
    await this.prisma.notification.updateMany({
      where: { id, userId },
      data: { read: true },
    });
  }

  /** Segna tutte le notifiche non lette dell'utente come lette */
  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });
  }

  // ─── Convenience: in-app + FCM ────────────────────────────────────────────

  /** Crea notifica in-app + opzionale push FCM per "round aggiunto" */
  async notifyRoundAdded(
    userId: string,
    fcmToken: string | null,
    roundNumber: number,
    matchId: string,
  ): Promise<void> {
    await this.create(
      userId,
      NotificationType.CHALLENGE,
      `Round ${roundNumber} registrato`,
      'Un nuovo round è stato inserito nella tua sfida.',
    );
    if (fcmToken) {
      await this.sendRoundAdded(fcmToken, roundNumber, matchId);
    }
  }

  /** Crea notifica in-app + opzionale push FCM per "match completato" */
  async notifyMatchCompleted(
    userId: string,
    fcmToken: string | null,
    winnerUsername: string,
    tournamentId: string,
    matchId: string,
  ): Promise<void> {
    await this.create(
      userId,
      NotificationType.RESULT,
      'Sfida completata',
      `Vincitore: ${winnerUsername}`,
    );
    if (fcmToken) {
      await this.sendMatchCompleted(fcmToken, winnerUsername, tournamentId, matchId);
    }
  }

  /** Crea notifica in-app + opzionale push FCM per "badge sbloccato" */
  async notifyBadgeUnlocked(
    userId: string,
    fcmToken: string | null,
    badgeName: string,
  ): Promise<void> {
    await this.create(
      userId,
      NotificationType.BADGE,
      'Badge sbloccato!',
      `Hai ottenuto il badge "${badgeName}"`,
    );
    if (fcmToken) {
      await this.sendBadgeUnlocked(fcmToken, badgeName);
    }
  }

  // ─── Push notifications (FCM) ─────────────────────────────────────────────

  async sendRoundAdded(
    fcmToken: string,
    roundNumber: number,
    matchId: string,
  ): Promise<void> {
    await this.sendPush(fcmToken, {
      title: `Round ${roundNumber} registrato`,
      body: 'Un nuovo round è stato inserito nella tua sfida.',
      data: { type: 'round_added', matchId },
    });
  }

  async sendMatchCompleted(
    fcmToken: string,
    winnerUsername: string,
    tournamentId: string,
    matchId: string,
  ): Promise<void> {
    await this.sendPush(fcmToken, {
      title: 'Sfida completata',
      body: `Vincitore: ${winnerUsername}`,
      data: { type: 'match_completed', tournamentId, matchId },
    });
  }

  async sendBadgeUnlocked(
    fcmToken: string,
    badgeName: string,
  ): Promise<void> {
    await this.sendPush(fcmToken, {
      title: 'Badge sbloccato!',
      body: `Hai ottenuto il badge "${badgeName}"`,
      data: { type: 'badge_unlocked', badgeName },
    });
  }

  // ─── Private ──────────────────────────────────────────────────────────────

  private async sendPush(
    token: string,
    notification: { title: string; body: string; data?: Record<string, string> },
  ): Promise<void> {
    if (!this.fcmEnabled) return;

    try {
      await admin.messaging().send({
        token,
        notification: { title: notification.title, body: notification.body },
        data: notification.data ?? {},
        webpush: {
          notification: {
            title: notification.title,
            body: notification.body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
          },
          fcmOptions: { link: '/' },
        },
      });
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (
        code === 'messaging/invalid-registration-token' ||
        code === 'messaging/registration-token-not-registered'
      ) {
        this.logger.debug(`FCM token non valido (${code}) — skip.`);
      } else {
        this.logger.warn(`Errore invio notifica FCM: ${err}`);
      }
    }
  }
}
