import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture, createComboFixture } from './helpers/fixtures';
import { authHeader, TestUser } from './helpers/auth.helper';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Role } from '@prisma/client';

/**
 * Utility: opens a match and submits a single round, returning the updated match.
 */
async function openMatch(app: INestApplication, matchId: string, adminToken: string) {
  return request(app.getHttpServer())
    .post(`/api/matches/${matchId}/open`)
    .set(authHeader(adminToken));
}

async function submitRound(
  app: INestApplication,
  matchId: string,
  adminToken: string,
  combo1Id: string,
  combo2Id: string,
  result: string,
  winnerId: string,
) {
  return request(app.getHttpServer())
    .post(`/api/matches/${matchId}/rounds`)
    .set(authHeader(adminToken))
    .send({ combo1Id, combo2Id, result, winnerId });
}

describe('Rounds (integration)', () => {
  let app: INestApplication;
  let admin: TestUser;
  let player1: TestUser;
  let player2: TestUser;
  let combo1Id: string;
  let combo2Id: string;
  let tournamentId: string;
  let matchId: string;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);

    admin   = await createUserFixture(app, { username: 'r_admin',   email: 'r_admin@test.local',   role: Role.ADMIN });
    player1 = await createUserFixture(app, { username: 'r_player1', email: 'r_player1@test.local' });
    player2 = await createUserFixture(app, { username: 'r_player2', email: 'r_player2@test.local' });

    // Build tournament with 2 players, start it
    const t = await request(app.getHttpServer())
      .post('/api/tournaments')
      .set(authHeader(admin.token))
      .send({ name: 'Rounds Test RR', type: 'ROUND_ROBIN' });
    tournamentId = t.body.id;

    const c1 = await createComboFixture(app, player1.id);
    const c2 = await createComboFixture(app, player2.id);
    combo1Id = c1.id;
    combo2Id = c2.id;

    await request(app.getHttpServer())
      .post(`/api/tournaments/${tournamentId}/register`)
      .set(authHeader(player1.token))
      .send({ comboIds: [c1.id] });
    await request(app.getHttpServer())
      .post(`/api/tournaments/${tournamentId}/register`)
      .set(authHeader(player2.token))
      .send({ comboIds: [c2.id] });

    await request(app.getHttpServer())
      .post(`/api/tournaments/${tournamentId}/start`)
      .set(authHeader(admin.token));

    const prisma = app.get(PrismaService);
    const match = await prisma.match.findFirst({ where: { tournamentId, isBye: false } });
    matchId = match!.id;

    await openMatch(app, matchId, admin.token);
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  // ─── Round submission ─────────────────────────────────────────────────────

  describe('POST /api/matches/:matchId/rounds', () => {
    it('admin submits a SPIN round (1 point)', async () => {
      const res = await submitRound(app, matchId, admin.token, combo1Id, combo2Id, 'SPIN', player1.id);
      expect(res.status).toBe(201);
      const lastRound = res.body.rounds?.[res.body.rounds.length - 1];
      expect(lastRound).toMatchObject({ result: 'SPIN', points: 1 });
    });

    it('admin submits an OVER round (2 points)', async () => {
      const res = await submitRound(app, matchId, admin.token, combo1Id, combo2Id, 'OVER', player1.id);
      expect(res.status).toBe(201);
      const lastRound = res.body.rounds?.[res.body.rounds.length - 1];
      expect(lastRound).toMatchObject({ result: 'OVER', points: 2 });
    });

    it('non-admin cannot submit rounds', async () => {
      await request(app.getHttpServer())
        .post(`/api/matches/${matchId}/rounds`)
        .set(authHeader(player1.token))
        .send({ combo1Id, combo2Id, result: 'SPIN', winnerId: player1.id })
        .expect(403);
    });

    it('rejects invalid result type', async () => {
      await request(app.getHttpServer())
        .post(`/api/matches/${matchId}/rounds`)
        .set(authHeader(admin.token))
        .send({ combo1Id, combo2Id, result: 'INVALID', winnerId: player1.id })
        .expect(400);
    });
  });

  // ─── Score accumulation & match winner ───────────────────────────────────

  describe('Score accumulation — first to 4 points wins', () => {
    let matchId2: string;
    let c1: string;
    let c2: string;

    beforeAll(async () => {
      // New tournament to get a fresh match
      const t2 = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'Score Test RR', type: 'ROUND_ROBIN' });

      const combo_p1 = await createComboFixture(app, player1.id);
      const combo_p2 = await createComboFixture(app, player2.id);
      c1 = combo_p1.id;
      c2 = combo_p2.id;

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t2.body.id}/register`)
        .set(authHeader(player1.token))
        .send({ comboIds: [combo_p1.id] });
      await request(app.getHttpServer())
        .post(`/api/tournaments/${t2.body.id}/register`)
        .set(authHeader(player2.token))
        .send({ comboIds: [combo_p2.id] });

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t2.body.id}/start`)
        .set(authHeader(admin.token));

      const prisma = app.get(PrismaService);
      const m2 = await prisma.match.findFirst({ where: { tournamentId: t2.body.id, isBye: false } });
      matchId2 = m2!.id;
      await openMatch(app, matchId2, admin.token);
    });

    it('BURST round awards 2 points', async () => {
      const res = await submitRound(app, matchId2, admin.token, c1, c2, 'BURST', player1.id);
      const lastRound = res.body.rounds?.[res.body.rounds.length - 1];
      expect(lastRound?.points).toBe(2);
    });

    it('EXTREME round awards 3 points', async () => {
      const res = await submitRound(app, matchId2, admin.token, c1, c2, 'EXTREME', player1.id);
      const lastRound = res.body.rounds?.[res.body.rounds.length - 1];
      expect(lastRound?.points).toBe(3);
    });

    it('match is COMPLETED when a player reaches 4 points (BURST=2 + EXTREME=3 = 5 ≥ 4)', async () => {
      // After above two rounds player1 has 2+3=5 points → match should be COMPLETED
      const prisma = app.get(PrismaService);
      const match = await prisma.match.findUnique({ where: { id: matchId2 } });
      expect(match!.status).toBe('COMPLETED');
      expect(match!.winnerId).toBe(player1.id);
    });

    it('cannot submit round to a COMPLETED match', async () => {
      await request(app.getHttpServer())
        .post(`/api/matches/${matchId2}/rounds`)
        .set(authHeader(admin.token))
        .send({ combo1Id: c1, combo2Id: c2, result: 'SPIN', winnerId: player1.id })
        .expect(400);
    });
  });

  // ─── BYE matches ─────────────────────────────────────────────────────────

  describe('BYE auto-win', () => {
    it('tournament with odd number of players generates a BYE match', async () => {
      const p3 = await createUserFixture(app, { username: 'r_player3', email: 'r_p3@test.local' });

      const tBye = await request(app.getHttpServer())
        .post('/api/tournaments')
        .set(authHeader(admin.token))
        .send({ name: 'BYE Test', type: 'SINGLE_ELIMINATION' });

      for (const [p, pid] of [[player1, player1.id], [player2, player2.id], [p3, p3.id]] as [TestUser, string][]) {
        const c = await createComboFixture(app, pid);
        await request(app.getHttpServer())
          .post(`/api/tournaments/${tBye.body.id}/register`)
          .set(authHeader(p.token))
          .send({ comboIds: [c.id] });
      }

      await request(app.getHttpServer())
        .post(`/api/tournaments/${tBye.body.id}/start`)
        .set(authHeader(admin.token));

      const prisma = app.get(PrismaService);
      const byeMatch = await prisma.match.findFirst({
        where: { tournamentId: tBye.body.id, isBye: true },
      });

      expect(byeMatch).not.toBeNull();
      expect(byeMatch!.status).toBe('COMPLETED');
    });
  });

  // ─── Round listing ────────────────────────────────────────────────────────

  describe('GET /api/matches/:matchId/rounds', () => {
    it('returns rounds of a match ordered by roundNumber', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/matches/${matchId}/rounds`)
        .set(authHeader(player1.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      // Verify ordering
      const numbers = res.body.map((r: { roundNumber: number }) => r.roundNumber);
      expect(numbers).toEqual([...numbers].sort((a, b) => a - b));
    });
  });
});
