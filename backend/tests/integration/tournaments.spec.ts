import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture, createComboFixture } from './helpers/fixtures';
import { authHeader, TestUser } from './helpers/auth.helper';
import { Role } from '@prisma/client';

describe('Tournaments (integration)', () => {
  let app: INestApplication;
  let admin: TestUser;
  let player1: TestUser;
  let player2: TestUser;
  let player3: TestUser;
  let player4: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);

    admin   = await createUserFixture(app, { username: 't_admin',   email: 't_admin@test.local',   role: Role.ADMIN });
    player1 = await createUserFixture(app, { username: 't_player1', email: 't_player1@test.local' });
    player2 = await createUserFixture(app, { username: 't_player2', email: 't_player2@test.local' });
    player3 = await createUserFixture(app, { username: 't_player3', email: 't_player3@test.local' });
    player4 = await createUserFixture(app, { username: 't_player4', email: 't_player4@test.local' });
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  // ─── Create tournament ────────────────────────────────────────────────────

  describe('POST /api/tournaments', () => {
    it('admin creates a ROUND_ROBIN tournament', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Round Robin Cup', type: 'ROUND_ROBIN' })
        .expect(201);

      expect(res.body).toMatchObject({ name: 'Round Robin Cup', type: 'ROUND_ROBIN', status: 'PENDING' });
    });

    it('admin creates SINGLE_ELIMINATION tournament', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Bracket Cup', type: 'SINGLE_ELIMINATION' })
        .expect(201);

      expect(res.body.type).toBe('SINGLE_ELIMINATION');
    });

    it('admin creates GROUPS_ELIMINATION tournament with config', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({
          name: 'Group Stage Cup',
          type: 'GROUPS_ELIMINATION',
          config: { groupSize: 4, qualifiedPerGroup: 2 },
        })
        .expect(201);

      expect(res.body.type).toBe('GROUPS_ELIMINATION');
    });

    it('admin creates SWISS tournament with config', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({
          name: 'Swiss Open',
          type: 'SWISS',
          config: { swissRounds: 4, topCut: 4 },
        })
        .expect(201);

      expect(res.body.type).toBe('SWISS');
    });

    it('non-admin cannot create tournament', async () => {
      await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(player1.token))
        .send({ name: 'Unauthorized Cup', type: 'ROUND_ROBIN' })
        .expect(403);
    });
  });

  // ─── Listing ──────────────────────────────────────────────────────────────

  describe('GET /api/tournaments', () => {
    it('returns list of tournaments with participant counts', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/tournaments')
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
    });
  });

  // ─── Registration ─────────────────────────────────────────────────────────

  describe('POST /api/tournaments/:id/register', () => {
    let tournamentId: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Registration Test', type: 'ROUND_ROBIN' });
      tournamentId = res.body.id;
    });

    it('player registers with 3 combos', async () => {
      const c1 = await createComboFixture(app, player1.id);
      const c2 = await createComboFixture(app, player1.id);
      const c3 = await createComboFixture(app, player1.id);

      await request(app.getHttpServer())
        .post(`/api/tournaments/${tournamentId}/register`)
        .set(authHeader(player1.token))
        .send({ comboIds: [c1.id, c2.id, c3.id] })
        .expect(201);
    });

    it('player registers with 1 combo (minimum)', async () => {
      const c = await createComboFixture(app, player2.id);

      await request(app.getHttpServer())
        .post(`/api/tournaments/${tournamentId}/register`)
        .set(authHeader(player2.token))
        .send({ comboIds: [c.id] })
        .expect(201);
    });

    it('rejects duplicate registration', async () => {
      const c = await createComboFixture(app, player2.id);

      await request(app.getHttpServer())
        .post(`/api/tournaments/${tournamentId}/register`)
        .set(authHeader(player2.token))
        .send({ comboIds: [c.id] })
        .expect(409);
    });

    it('rejects combo belonging to another user', async () => {
      const foreignCombo = await createComboFixture(app, player1.id);
      const c = await createComboFixture(app, player3.id);

      await request(app.getHttpServer())
        .post(`/api/tournaments/${tournamentId}/register`)
        .set(authHeader(player3.token))
        .send({ comboIds: [c.id, foreignCombo.id] })
        .expect(403);
    });
  });

  // ─── Start tournament ─────────────────────────────────────────────────────

  describe('POST /api/tournaments/:id/start', () => {
    let tournamentId: string;

    beforeAll(async () => {
      const t = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Start Test RR', type: 'ROUND_ROBIN' });
      tournamentId = t.body.id;

      // Register 4 players with 1 combo each
      for (const player of [player1, player2, player3, player4]) {
        const combo = await createComboFixture(app, player.id);
        await request(app.getHttpServer())
          .post(`/api/tournaments/${tournamentId}/register`)
          .set(authHeader(player.token))
          .send({ comboIds: [combo.id] });
      }
    });

    it('admin starts tournament and status becomes ACTIVE', async () => {
      const res = await request(app.getHttpServer())
        .post(`/api/tournaments/${tournamentId}/start`)
        .set(authHeader(admin.token))
        .expect(201);

      expect(res.body.status).toBe('ACTIVE');
    });

    it('generates matches for round robin (n*(n-1)/2)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/tournaments/${tournamentId}`)
        .set(authHeader(admin.token))
        .expect(200);

      // 4 players → 6 matches (4*3/2)
      const realMatches = res.body.matches.filter((m: { isBye: boolean }) => !m.isBye);
      expect(realMatches.length).toBe(6);
    });

    it('non-admin cannot start tournament', async () => {
      const t = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Unauthorized Start', type: 'ROUND_ROBIN' });

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t.body.id}/start`)
        .set(authHeader(player1.token))
        .expect(403);
    });
  });
});
