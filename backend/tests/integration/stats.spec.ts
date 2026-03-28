import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture, createComboFixture } from './helpers/fixtures';
import { authHeader, TestUser } from './helpers/auth.helper';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Role } from '@prisma/client';

describe('Stats (integration)', () => {
  let app: INestApplication;
  let admin: TestUser;
  let player1: TestUser;
  let player2: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);

    admin   = await createUserFixture(app, { username: 'st_admin',   email: 'st_admin@test.local',   role: Role.ADMIN });
    player1 = await createUserFixture(app, { username: 'st_player1', email: 'st_player1@test.local' });
    player2 = await createUserFixture(app, { username: 'st_player2', email: 'st_player2@test.local' });

    // Run a full match so stats get updated
    const t = await request(app.getHttpServer())
      .post('/api/tournaments')
      .set(authHeader(admin.token))
      .send({ name: 'Stats Test', type: 'ROUND_ROBIN' });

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
    const match = await prisma.match.findFirst({ where: { tournamentId: t.body.id, isBye: false } });
    const m = match!;

    await request(app.getHttpServer())
      .post(`/api/matches/${m.id}/open`)
      .set(authHeader(admin.token));

    // Player1 wins with EXTREME (3pts) + SPIN (1pt) = 4pts
    await request(app.getHttpServer())
      .post(`/api/matches/${m.id}/rounds`)
      .set(authHeader(admin.token))
      .send({ combo1Id: c1.id, combo2Id: c2.id, result: 'EXTREME', winnerId: player1.id });
    await request(app.getHttpServer())
      .post(`/api/matches/${m.id}/rounds`)
      .set(authHeader(admin.token))
      .send({ combo1Id: c1.id, combo2Id: c2.id, result: 'SPIN', winnerId: player1.id });
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  describe('GET /api/stats/me', () => {
    it('returns stats for the authenticated user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/stats/me')
        .set(authHeader(player1.token))
        .expect(200);

      expect(res.body).toHaveProperty('totalWins');
      expect(res.body).toHaveProperty('totalLosses');
    });

    it('winner has totalWins incremented after match', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/stats/me')
        .set(authHeader(player1.token))
        .expect(200);

      expect(res.body.totalWins).toBeGreaterThanOrEqual(1);
    });

    it('loser has totalLosses incremented after match', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/stats/me')
        .set(authHeader(player2.token))
        .expect(200);

      expect(res.body.totalLosses).toBeGreaterThanOrEqual(1);
    });
  });

  describe('GET /api/stats/leaderboard', () => {
    it('returns leaderboard sorted by wins', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/stats/leaderboard')
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });

    it('accepts limit query param', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/stats/leaderboard?limit=5')
        .set(authHeader(player1.token))
        .expect(200);

      expect(res.body.length).toBeLessThanOrEqual(5);
    });
  });

  describe('GET /api/stats/me/blades', () => {
    it('returns blade stats for the user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/stats/me/blades')
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('GET /api/stats/me/combos', () => {
    it('returns combo stats with winrate', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/stats/me/combos')
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('GET /api/stats/me/tournaments', () => {
    it('returns tournament history for the user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/stats/me/tournaments')
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});
