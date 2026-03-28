import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture, createComboFixture } from './helpers/fixtures';
import { authHeader, TestUser } from './helpers/auth.helper';
import { PrismaService } from '../../src/prisma/prisma.service';
import { MockGatewayService } from './mocks/gateway.mock';
import { GatewayService } from '../../src/gateway/gateway.service';
import { Role } from '@prisma/client';

describe('Notifications / WebSocket events (integration)', () => {
  let app: INestApplication;
  let admin: TestUser;
  let player1: TestUser;
  let player2: TestUser;
  let mockGateway: MockGatewayService;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);

    admin   = await createUserFixture(app, { username: 'notif_admin',   email: 'notif_admin@test.local',   role: Role.ADMIN });
    player1 = await createUserFixture(app, { username: 'notif_player1', email: 'notif_player1@test.local' });
    player2 = await createUserFixture(app, { username: 'notif_player2', email: 'notif_player2@test.local' });

    // Get the mock gateway so we can inspect emitted events
    mockGateway = app.get<MockGatewayService>(GatewayService as any);
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  beforeEach(() => {
    mockGateway.clearEvents();
  });

  // ─── Tournament started event ─────────────────────────────────────────────

  describe('tournament:started event', () => {
    it('emits when admin starts a tournament', async () => {
      const t = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Notif Start Test', type: 'ROUND_ROBIN' });

      const c1 = await createComboFixture(app, player1.id);
      const c2 = await createComboFixture(app, player2.id);

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/register`)
        .set(authHeader(player1.token))
        .send({ comboIds: [c1.id] });
      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/register`)
        .set(authHeader(player2.token))
        .send({ comboIds: [c2.id] });

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/start`)
        .set(authHeader(admin.token))
        .expect(201);

      const startedEvents = mockGateway.emittedEvents.filter(
        (e) => e.event === 'tournament:started',
      );
      expect(startedEvents.length).toBeGreaterThanOrEqual(1);
    });
  });

  // ─── Round added & score updated events ──────────────────────────────────

  describe('round:added & score:updated events', () => {
    it('emits events when a round is submitted', async () => {
      const t = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Notif Round Test', type: 'ROUND_ROBIN' });

      const c1 = await createComboFixture(app, player1.id);
      const c2 = await createComboFixture(app, player2.id);

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/register`)
        .set(authHeader(player1.token))
        .send({ comboIds: [c1.id] });
      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/register`)
        .set(authHeader(player2.token))
        .send({ comboIds: [c2.id] });

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/start`)
        .set(authHeader(admin.token));

      const prisma = app.get(PrismaService);
      const match = await prisma.match.findFirst({
        where: { tournamentId: t.body.id, isBye: false },
      });

      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/open`)
        .set(authHeader(admin.token));

      mockGateway.clearEvents();

      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/rounds`)
        .set(authHeader(admin.token))
        .send({ combo1Id: c1.id, combo2Id: c2.id, result: 'SPIN', winnerId: player1.id })
        .expect(201);

      const roundAdded = mockGateway.emittedEvents.some((e) => e.event === 'round:added');
      const scoreUpdated = mockGateway.emittedEvents.some((e) => e.event === 'score:updated');

      expect(roundAdded).toBe(true);
      expect(scoreUpdated).toBe(true);
    });
  });

  // ─── Match completed event ────────────────────────────────────────────────

  describe('match:completed event', () => {
    it('emits when match reaches the win threshold', async () => {
      const t = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Notif Complete Test', type: 'ROUND_ROBIN' });

      const c1 = await createComboFixture(app, player1.id);
      const c2 = await createComboFixture(app, player2.id);

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/register`)
        .set(authHeader(player1.token))
        .send({ comboIds: [c1.id] });
      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/register`)
        .set(authHeader(player2.token))
        .send({ comboIds: [c2.id] });

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/start`)
        .set(authHeader(admin.token));

      const prisma = app.get(PrismaService);
      const match = await prisma.match.findFirst({
        where: { tournamentId: t.body.id, isBye: false },
      });

      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/open`)
        .set(authHeader(admin.token));

      mockGateway.clearEvents();

      // EXTREME(3) + SPIN(1) = 4 → match complete
      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/rounds`)
        .set(authHeader(admin.token))
        .send({ combo1Id: c1.id, combo2Id: c2.id, result: 'EXTREME', winnerId: player1.id });

      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/rounds`)
        .set(authHeader(admin.token))
        .send({ combo1Id: c1.id, combo2Id: c2.id, result: 'SPIN', winnerId: player1.id });

      const matchCompleted = mockGateway.emittedEvents.some((e) => e.event === 'match:completed');
      expect(matchCompleted).toBe(true);
    });
  });

  // ─── standings:updated event ──────────────────────────────────────────────

  describe('standings:updated event', () => {
    it('emits when standings change after match completion', async () => {
      const t = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Notif Standings Test', type: 'ROUND_ROBIN' });

      const c1 = await createComboFixture(app, player1.id);
      const c2 = await createComboFixture(app, player2.id);

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/register`)
        .set(authHeader(player1.token))
        .send({ comboIds: [c1.id] });
      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/register`)
        .set(authHeader(player2.token))
        .send({ comboIds: [c2.id] });

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/start`)
        .set(authHeader(admin.token));

      const prisma = app.get(PrismaService);
      const match = await prisma.match.findFirst({
        where: { tournamentId: t.body.id, isBye: false },
      });

      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/open`)
        .set(authHeader(admin.token));

      mockGateway.clearEvents();

      // Complete the match
      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/rounds`)
        .set(authHeader(admin.token))
        .send({ combo1Id: c1.id, combo2Id: c2.id, result: 'EXTREME', winnerId: player1.id });
      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/rounds`)
        .set(authHeader(admin.token))
        .send({ combo1Id: c1.id, combo2Id: c2.id, result: 'SPIN', winnerId: player1.id });

      const standingsUpdated = mockGateway.emittedEvents.some(
        (e) => e.event === 'standings:updated',
      );
      expect(standingsUpdated).toBe(true);
    });
  });

  // ─── FCM mock (placeholder) ───────────────────────────────────────────────

  describe('FCM notifications (mocked)', () => {
    it('GatewayService mock records all emitted events', () => {
      // Ensure the mock is properly injected and tracking events
      expect(mockGateway).toBeDefined();
      expect(Array.isArray(mockGateway.emittedEvents)).toBe(true);
    });

    it('clearEvents resets the event log', () => {
      mockGateway.emittedEvents.push({ event: 'test', tournamentId: 'x', payload: {} });
      expect(mockGateway.emittedEvents.length).toBe(1);
      mockGateway.clearEvents();
      expect(mockGateway.emittedEvents.length).toBe(0);
    });
  });
});
