import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture, createComboFixture } from './helpers/fixtures';
import { authHeader, TestUser } from './helpers/auth.helper';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Role } from '@prisma/client';

describe('Badges (integration)', () => {
  let app: INestApplication;
  let admin: TestUser;
  let player1: TestUser;
  let player2: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);

    admin   = await createUserFixture(app, { username: 'bg_admin',   email: 'bg_admin@test.local',   role: Role.ADMIN });
    player1 = await createUserFixture(app, { username: 'bg_player1', email: 'bg_player1@test.local' });
    player2 = await createUserFixture(app, { username: 'bg_player2', email: 'bg_player2@test.local' });
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  // ─── Badge management (admin) ─────────────────────────────────────────────

  describe('POST /api/badges', () => {
    it('admin creates a badge', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/badges')
        .set(authHeader(admin.token))
        .send({
          name: 'First Win',
          description: 'Win your first match',
          condition: { type: 'totalWins', threshold: 1 },
        })
        .expect(201);

      expect(res.body).toMatchObject({ name: 'First Win' });
    });

    it('non-admin cannot create badge', async () => {
      await request(app.getHttpServer())
        .post('/api/badges')
        .set(authHeader(player1.token))
        .send({
          name: 'Unauthorized Badge',
          description: 'Should fail',
          condition: { type: 'totalWins', threshold: 1 },
        })
        .expect(403);
    });
  });

  describe('GET /api/badges', () => {
    it('returns all badges with user unlock status', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/badges')
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  // ─── Badge trigger after match ────────────────────────────────────────────

  describe('Badge trigger after match completion', () => {
    it('unlocks "First Win" badge for match winner', async () => {
      // Create badge with threshold=1
      await request(app.getHttpServer())
        .post('/api/badges')
        .set(authHeader(admin.token))
        .send({
          name: 'First Win Badge',
          description: 'Awarded for winning 1 match',
          condition: { type: 'totalWins', threshold: 1 },
        });

      // Run a complete match so player1 wins
      const t = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Badge Trigger Test', type: 'ROUND_ROBIN' });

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

      // Player1 wins with EXTREME(3) + SPIN(1) = 4pts
      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/rounds`)
        .set(authHeader(admin.token))
        .send({ combo1Id: c1.id, combo2Id: c2.id, result: 'EXTREME', winnerId: player1.id });
      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/rounds`)
        .set(authHeader(admin.token))
        .send({ combo1Id: c1.id, combo2Id: c2.id, result: 'SPIN', winnerId: player1.id });

      // Check badge was unlocked for player1
      const res = await request(app.getHttpServer())
        .get('/api/badges/my')
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      // Badge should be present (engine fires automatically)
      const badgeNames = res.body.map((b: { badge: { name: string } }) => b.badge?.name ?? b.name);
      expect(badgeNames.some((n: string) => n.includes('Win'))).toBe(true);
    });
  });
});
