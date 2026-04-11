import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture, createComboFixture } from './helpers/fixtures';
import { authHeader, TestUser } from './helpers/auth.helper';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Role } from '@prisma/client';

describe('Missions (integration)', () => {
  let app: INestApplication;
  let admin: TestUser;
  let player1: TestUser;
  let player2: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);

    admin   = await createUserFixture(app, { username: 'ms_admin',   email: 'ms_admin@test.local',   role: Role.ADMIN });
    player1 = await createUserFixture(app, { username: 'ms_player1', email: 'ms_player1@test.local' });
    player2 = await createUserFixture(app, { username: 'ms_player2', email: 'ms_player2@test.local' });
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  // ─── Mission management (admin) ───────────────────────────────────────────

  describe('POST /api/missions', () => {
    it('admin creates a DAILY mission', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/missions')
        .set(authHeader(admin.token))
        .send({
          name: 'Win 3 Matches',
          description: 'Win 3 matches today',
          type: 'DAILY',
          condition: { type: 'matchesWon', target: 3 },
        })
        .expect(201);

      expect(res.body).toMatchObject({ name: 'Win 3 Matches', type: 'DAILY' });
    });

    it('admin creates a WEEKLY mission', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/missions')
        .set(authHeader(admin.token))
        .send({
          name: 'Play 10 Rounds',
          description: 'Play 10 rounds this week',
          type: 'WEEKLY',
          condition: { type: 'roundsPlayed', target: 10 },
        })
        .expect(201);

      expect(res.body.type).toBe('WEEKLY');
    });

    it('admin creates a TOURNAMENT mission', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/missions')
        .set(authHeader(admin.token))
        .send({
          name: 'Tournament Participant',
          description: 'Participate in a tournament',
          type: 'TOURNAMENT',
          condition: { type: 'tournamentParticipation', target: 1 },
        })
        .expect(201);

      expect(res.body.type).toBe('TOURNAMENT');
    });

    it('non-admin cannot create mission', async () => {
      await request(app.getHttpServer())
        .post('/api/missions')
        .set(authHeader(player1.token))
        .send({
          name: 'Fake Mission',
          description: 'Should fail',
          type: 'DAILY',
          condition: { type: 'matchesWon', target: 1 },
        })
        .expect(403);
    });
  });

  describe('GET /api/missions', () => {
    it('returns all active missions', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/missions')
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('GET /api/missions/my', () => {
    it('returns user missions with progress', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/missions/my')
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  // ─── Mission progress trigger ─────────────────────────────────────────────

  describe('Mission progress after match', () => {
    it('matchesWon mission progress increments after player wins', async () => {
      // Create mission
      await request(app.getHttpServer())
        .post('/api/missions')
        .set(authHeader(admin.token))
        .send({
          name: 'Win 1 Match Progress',
          description: 'Win 1 match',
          type: 'DAILY',
          condition: { type: 'matchesWon', target: 1 },
        });

      // Assign the mission to player1 (missions created after registration need manual assignment)
      const prisma = app.get(PrismaService);
      const mission = await prisma.mission.findFirst({ where: { name: 'Win 1 Match Progress' } });
      if (mission) {
        await prisma.userMission.upsert({
          where: { userId_missionId: { userId: player1.id, missionId: mission.id } },
          create: { userId: player1.id, missionId: mission.id },
          update: {},
        });
      }

      // Run a match where player1 wins
      const t = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Mission Test', type: 'ROUND_ROBIN' });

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

      const match = await prisma.match.findFirst({
        where: { tournamentId: t.body.id, isBye: false },
      });

      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/open`)
        .set(authHeader(admin.token));

      // Burst (2pts) + OVER (2pts) = 4pts → player1 wins
      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/rounds`)
        .set(authHeader(admin.token))
        .send({ combo1Id: c1.id, combo2Id: c2.id, result: 'BURST', winnerId: player1.id });
      await request(app.getHttpServer())
        .post(`/api/matches/${match!.id}/rounds`)
        .set(authHeader(admin.token))
        .send({ combo1Id: c1.id, combo2Id: c2.id, result: 'OVER', winnerId: player1.id });

      // Mission engine runs as fire-and-forget — give it time to complete
      await new Promise((r) => setTimeout(r, 300));

      // Check missions progress was updated
      const res = await request(app.getHttpServer())
        .get('/api/missions/my')
        .set(authHeader(player1.token))
        .expect(200);

      // At least one mission should have progress > 0
      const progressed = res.body.some((m: { progress: number }) => m.progress > 0);
      expect(progressed).toBe(true);
    });
  });
});
