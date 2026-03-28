import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture, createBladeFixture, createRacketFixture, createTipFixture, createComboFixture, createTournamentFixture } from './helpers/fixtures';
import { authHeader, TestUser } from './helpers/auth.helper';
import { PrismaService } from '../../src/prisma/prisma.service';
import { Role } from '@prisma/client';

describe('Combos (integration)', () => {
  let app: INestApplication;
  let user: TestUser;
  let otherUser: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);

    user = await createUserFixture(app, { username: 'combo_owner', email: 'combo@test.local' });
    otherUser = await createUserFixture(app, { username: 'combo_other', email: 'combo_other@test.local' });
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  // ─── Creation ─────────────────────────────────────────────────────────────

  describe('POST /api/combos', () => {
    it('creates a valid combo (1 blade + 1 racket + 1 bit)', async () => {
      const blade  = await createBladeFixture(app, user.id);
      const racket = await createRacketFixture(app, user.id);
      const tip    = await createTipFixture(app, user.id);

      const res = await request(app.getHttpServer())
        .post('/api/combos')
        .set(authHeader(user.token))
        .send({ bladeId: blade.id, racketId: racket.id, tipId: tip.id })
        .expect(201);

      expect(res.body).toMatchObject({
        bladeId: blade.id,
        racketId: racket.id,
        tipId: tip.id,
        userId: user.id,
      });
    });

    it('rejects combo using another user\'s blade', async () => {
      const foreignBlade = await createBladeFixture(app, otherUser.id);
      const racket       = await createRacketFixture(app, user.id);
      const tip          = await createTipFixture(app, user.id);

      await request(app.getHttpServer())
        .post('/api/combos')
        .set(authHeader(user.token))
        .send({ bladeId: foreignBlade.id, racketId: racket.id, tipId: tip.id })
        .expect(403);
    });

    it('rejects combo with missing tipId', async () => {
      const blade  = await createBladeFixture(app, user.id);
      const racket = await createRacketFixture(app, user.id);

      await request(app.getHttpServer())
        .post('/api/combos')
        .set(authHeader(user.token))
        .send({ bladeId: blade.id, racketId: racket.id })
        .expect(400);
    });
  });

  // ─── Immutability ─────────────────────────────────────────────────────────

  describe('Combo immutability', () => {
    it('has no PATCH endpoint (combo is immutable after creation)', async () => {
      const combo = await createComboFixture(app, user.id);

      // No PATCH route should exist on combos
      await request(app.getHttpServer())
        .patch(`/api/combos/${combo.id}`)
        .set(authHeader(user.token))
        .send({ bladeId: combo.bladeId })
        .expect(404);
    });

    it('combo fields remain unchanged after creation', async () => {
      const combo = await createComboFixture(app, user.id);

      const res = await request(app.getHttpServer())
        .get(`/api/combos/${combo.id}`)
        .set(authHeader(user.token))
        .expect(200);

      expect(res.body.bladeId).toBe(combo.bladeId);
      expect(res.body.racketId).toBe(combo.racketId);
      expect(res.body.tipId).toBe(combo.tipId);
    });
  });

  // ─── Reuse across tournaments ──────────────────────────────────────────────

  describe('Combo reuse in multiple tournaments', () => {
    it('allows the same combo to be registered in two different tournaments', async () => {
      const admin = await createUserFixture(app, {
        username: 'combo_admin',
        email: 'combo_admin@test.local',
        role: Role.ADMIN,
      });

      const combo = await createComboFixture(app, user.id);

      const t1 = await createTournamentFixture(app, admin.id, { name: 'Combo Tourney 1' });
      const t2 = await createTournamentFixture(app, admin.id, { name: 'Combo Tourney 2' });

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t1.id}/register`)
        .set(authHeader(user.token))
        .send({ comboIds: [combo.id] })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/api/tournaments/${t2.id}/register`)
        .set(authHeader(user.token))
        .send({ comboIds: [combo.id] })
        .expect(201);

      // Verify the combo is registered in both tournaments
      const prisma = app.get(PrismaService);
      const registrations = await prisma.tournamentRegistration.findMany({
        where: { userId: user.id },
        include: { selectedCombos: true },
      });
      expect(registrations.length).toBeGreaterThanOrEqual(2);
    });
  });

  // ─── Listing ──────────────────────────────────────────────────────────────

  describe('GET /api/combos/my', () => {
    it('returns only combos of authenticated user', async () => {
      await createComboFixture(app, otherUser.id);

      const res = await request(app.getHttpServer())
        .get('/api/combos/my')
        .set(authHeader(user.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      res.body.forEach((c: { userId: string }) => expect(c.userId).toBe(user.id));
    });
  });
});
