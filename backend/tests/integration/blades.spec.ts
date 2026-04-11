import request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture, getSharedCatalogIds } from './helpers/fixtures';
import { authHeader, TestUser } from './helpers/auth.helper';

describe('Blades / Rackets / Bits (integration)', () => {
  let app: INestApplication;
  let user: TestUser;
  let otherUser: TestUser;
  let bladeCatalogId: string;
  let racketCatalogId: string;
  let tipCatalogId: string;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);

    user = await createUserFixture(app, { username: 'blade_owner', email: 'blade@test.local' });
    otherUser = await createUserFixture(app, { username: 'blade_other', email: 'blade_other@test.local' });

    const ids = await getSharedCatalogIds(app);
    bladeCatalogId = ids.bladeCatalogId;
    racketCatalogId = ids.racketCatalogId;
    tipCatalogId = ids.tipCatalogId;
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  // ─── Blades ───────────────────────────────────────────────────────────────

  describe('POST /api/blades', () => {
    it('creates a blade for authenticated user', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/blades')
        .set(authHeader(user.token))
        .send({ bladeCatalogId })
        .expect(201);

      expect(res.body).toMatchObject({ bladeCatalogId, ownerId: user.id });
      expect(res.body.bladeCatalog).toBeDefined();
    });

    it('requires authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/blades')
        .send({ bladeCatalogId })
        .expect(401);
    });

    it('rejects unknown catalog ID', async () => {
      await request(app.getHttpServer())
        .post('/api/blades')
        .set(authHeader(user.token))
        .send({ bladeCatalogId: '00000000-0000-0000-0000-000000000000' })
        .expect(404);
    });
  });

  describe('GET /api/blades/my', () => {
    it('returns only blades of the authenticated user', async () => {
      await request(app.getHttpServer())
        .post('/api/blades')
        .set(authHeader(otherUser.token))
        .send({ bladeCatalogId });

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
    it('creates a racket from catalog', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/rackets')
        .set(authHeader(user.token))
        .send({ racketCatalogId })
        .expect(201);

      expect(res.body).toMatchObject({ racketCatalogId, ownerId: user.id });
      expect(res.body.racketCatalog).toBeDefined();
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
    it('creates a tip from catalog', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/tips')
        .set(authHeader(user.token))
        .send({ tipCatalogId })
        .expect(201);

      expect(res.body).toMatchObject({ tipCatalogId, ownerId: user.id });
      expect(res.body.tipCatalog).toBeDefined();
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
