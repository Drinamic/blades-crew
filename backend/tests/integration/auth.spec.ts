import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { authHeader } from './helpers/auth.helper';

describe('Auth (integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  // ─── Registration ──────────────────────────────────────────────────────────

  describe('POST /api/auth/register', () => {
    it('registers a new user and returns access_token + user', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'auth_user1', email: 'auth1@test.local', password: 'Password123!' })
        .expect(201);

      expect(res.body).toHaveProperty('access_token');
      expect(res.body.user).toMatchObject({
        username: 'auth_user1',
        email: 'auth1@test.local',
      });
      expect(res.body.user).not.toHaveProperty('passwordHash');
    });

    it('rejects duplicate username', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'auth_user1', email: 'other@test.local', password: 'Password123!' })
        .expect(409);
    });

    it('rejects duplicate email', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'auth_user2', email: 'auth1@test.local', password: 'Password123!' })
        .expect(409);
    });

    it('rejects weak password (< 8 chars)', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'auth_user3', email: 'auth3@test.local', password: 'short' })
        .expect(400);
    });

    it('rejects invalid email format', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'auth_user4', email: 'not-an-email', password: 'Password123!' })
        .expect(400);
    });
  });

  // ─── Login ─────────────────────────────────────────────────────────────────

  describe('POST /api/auth/login', () => {
    beforeAll(async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'login_test', email: 'login@test.local', password: 'Password123!' });
    });

    it('logs in with email and returns token', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ identifier: 'login@test.local', password: 'Password123!' })
        .expect(201);

      expect(res.body).toHaveProperty('access_token');
    });

    it('logs in with username and returns token', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ identifier: 'login_test', password: 'Password123!' })
        .expect(201);

      expect(res.body).toHaveProperty('access_token');
    });

    it('rejects wrong password', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ identifier: 'login@test.local', password: 'WrongPass!' })
        .expect(401);
    });

    it('rejects unknown user', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ identifier: 'nobody@test.local', password: 'Password123!' })
        .expect(401);
    });
  });

  // ─── Me ───────────────────────────────────────────────────────────────────

  describe('GET /api/auth/me', () => {
    let token: string;

    beforeAll(async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ username: 'me_user', email: 'me@test.local', password: 'Password123!' });
      token = res.body.access_token;
    });

    it('returns current user payload from JWT', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set(authHeader(token))
        .expect(200);

      expect(res.body).toHaveProperty('sub');
      expect(res.body).toHaveProperty('username', 'me_user');
    });

    it('rejects request without token', async () => {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .expect(401);
    });

    it('rejects request with invalid token', async () => {
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set({ Authorization: 'Bearer invalid.token.here' })
        .expect(401);
    });
  });
});
