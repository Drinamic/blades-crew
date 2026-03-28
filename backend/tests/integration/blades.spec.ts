import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture, PLACEHOLDER } from './helpers/fixtures';
import { authHeader, TestUser } from './helpers/auth.helper';

describe('Blades / Rackets / Bits (integration)', () => {
  let app: INestApplication;
  let user: TestUser;
  let otherUser: TestUser;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);

    user = await createUserFixture(app, { username: 'blade_owner', email: 'blade@test.local' });
    otherUser = await createUserFixture(app, { username: 'blade_other', email: 'blade_other@test.local' });
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  // ─── Blades ───────────────────────────────────────────────────────────────

  describe('POST /api/blades', () => {
    it('creates a blade for authenticated user with placeholder image', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/blades')
        .set(authHeader(user.token))
        .send({ name: 'Dragon Blade', type: 'ATTACK', imageUrl: PLACEHOLDER.blade })
        .expect(201);

      expect(res.body).toMatchObject({ name: 'Dragon Blade', type: 'ATTACK' });
      expect(res.body.imageUrl).toBe(PLACEHOLDER.blade);
      expect(res.body.ownerId).toBe(user.id);
    });

    it('requires authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/blades')
        .send({ name: 'No Auth Blade', type: 'DEFENSE' })
        .expect(401);
    });

    it('validates blade type enum', async () => {
      await request(app.getHttpServer())
        .post('/api/blades')
        .set(authHeader(user.token))
        .send({ name: 'Bad Type', type: 'INVALID' })
        .expect(400);
    });
  });

  describe('GET /api/blades/my', () => {
    it('returns only blades of the authenticated user', async () => {
      // Create blade for otherUser
      await request(app.getHttpServer())
        .post('/api/blades')
        .set(authHeader(otherUser.token))
        .send({ name: 'Other Blade', type: 'DEFENSE' });

      const res = await request(app.getHttpServer())
        .get('/api/blades/my')
        .set(authHeader(user.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      res.body.forEach((b: { ownerId: string }) => expect(b.ownerId).toBe(user.id));
    });
  });

  // ─── Rackets ──────────────────────────────────────────────────────────────

  describe('POST /api/rackets', () => {
    it('creates a racket with placeholder image', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/rackets')
        .set(authHeader(user.token))
        .send({ name: 'Storm Disk', type: 'ATTACK', imageUrl: PLACEHOLDER.racket })
        .expect(201);

      expect(res.body).toMatchObject({ name: 'Storm Disk', type: 'ATTACK' });
      expect(res.body.imageUrl).toBe(PLACEHOLDER.racket);
    });
  });

  describe('GET /api/rackets/my', () => {
    it('returns rackets of authenticated user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/rackets/my')
        .set(authHeader(user.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  // ─── Tips (Bits) ──────────────────────────────────────────────────────────

  describe('POST /api/tips', () => {
    it('creates a bit/tip with placeholder image', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/tips')
        .set(authHeader(user.token))
        .send({ name: 'Flat Bit', type: 'ATTACK', imageUrl: PLACEHOLDER.bit })
        .expect(201);

      expect(res.body).toMatchObject({ name: 'Flat Bit', type: 'ATTACK' });
      expect(res.body.imageUrl).toBe(PLACEHOLDER.bit);
    });
  });

  describe('GET /api/tips/my', () => {
    it('returns tips of authenticated user', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/tips/my')
        .set(authHeader(user.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});
