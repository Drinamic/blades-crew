import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture, createComboFixture, createTournamentFixture } from './helpers/fixtures';
import { authHeader, TestUser } from './helpers/auth.helper';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Role } from '@prisma/client';

describe('Matches (integration)', () => {
  let app: INestApplication;
  let admin: TestUser;
  let player1: TestUser;
  let player2: TestUser;
  let tournamentId: string;
  let matchId: string;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);

    admin   = await createUserFixture(app, { username: 'm_admin',   email: 'm_admin@test.local',   role: Role.ADMIN });
    player1 = await createUserFixture(app, { username: 'm_player1', email: 'm_player1@test.local' });
    player2 = await createUserFixture(app, { username: 'm_player2', email: 'm_player2@test.local' });

    // Create & start a tournament to generate matches
    const t = await request(app.getHttpServer())
      .post('/api/tournaments')
      .set(authHeader(admin.token))
      .send({ name: 'Match Test RR', type: 'ROUND_ROBIN' });
    tournamentId = t.body.id;

    for (const player of [player1, player2]) {
      const combo = await createComboFixture(app, player.id);
      await request(app.getHttpServer())
        .post(`/api/tournaments/${tournamentId}/register`)
        .set(authHeader(player.token))
        .send({ comboIds: [combo.id] });
    }

    await request(app.getHttpServer())
      .post(`/api/tournaments/${tournamentId}/start`)
      .set(authHeader(admin.token));

    // Pick the first generated match
    const prisma = app.get(PrismaService);
    const match = await prisma.match.findFirst({ where: { tournamentId, isBye: false } });
    matchId = match!.id;
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  describe('GET /api/matches/tournament/:id', () => {
    it('returns matches for a tournament', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/matches/tournament/${tournamentId}`)
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/matches/my', () => {
    it('returns matches for authenticated user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/matches/my')
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/matches/:id', () => {
    it('returns match detail', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/matches/${matchId}`)
        .set(authHeader(player1.token))
        .expect(200);

      expect(res.body).toHaveProperty('id', matchId);
      expect(res.body).toHaveProperty('player1Id');
      expect(res.body).toHaveProperty('player2Id');
      expect(res.body).toHaveProperty('rounds');
    });
  });

  describe('POST /api/matches/:id/open', () => {
    it('admin opens a PENDING match → IN_PROGRESS', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/matches/${matchId}/open`)
        .set(authHeader(admin.token))
        .expect(201);

      expect(res.body.status).toBe('IN_PROGRESS');
    });

    it('non-admin cannot open a match', async () => {
      // Create another match via a second tournament
      const t2 = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Open Guard Test', type: 'ROUND_ROBIN' });

      const c1 = await createComboFixture(app, player1.id);
      const c2 = await createComboFixture(app, player2.id);
      await request(app.getHttpServer())
        .post(`/api/tournaments/${t2.body.id}/register`)
        .set(authHeader(player1.token))
        .send({ comboIds: [c1.id] });
      await request(app.getHttpServer())
        .post(`/api/tournaments/${t2.body.id}/register`)
        .set(authHeader(player2.token))
        .send({ comboIds: [c2.id] });
      await request(app.getHttpServer())
        .post(`/api/tournaments/${t2.body.id}/start`)
        .set(authHeader(admin.token));

      const prisma = app.get(PrismaService);
      const m2 = await prisma.match.findFirst({ where: { tournamentId: t2.body.id, isBye: false } });

      await request(app.getHttpServer())
        .post(`/api/matches/${m2!.id}/open`)
        .set(authHeader(player1.token))
        .expect(403);
    });
  });
});
