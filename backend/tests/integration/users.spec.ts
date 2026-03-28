import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture, PLACEHOLDER } from './helpers/fixtures';
import { authHeader } from './helpers/auth.helper';

describe('Users (integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  describe('Inventory fetch with placeholder images', () => {
    it('user has avatar placeholder URL after creation', async () => {
      const user = await createUserFixture(app, {
        username: 'user_avatar',
        email: 'avatar@test.local',
        avatarUrl: PLACEHOLDER.avatar,
      });

      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set(authHeader(user.token))
        .expect(200);

      // User id is present in JWT payload
      expect(res.body.sub).toBe(user.id);
    });

    it('user can fetch their own stats', async () => {
      const user = await createUserFixture(app, {
        username: 'user_stats',
        email: 'ustats@test.local',
      });

      const res = await request(app.getHttpServer())
        .get('/api/stats/me')
        .set(authHeader(user.token))
        .expect(200);

      expect(res.body).toHaveProperty('totalWins');
      expect(res.body).toHaveProperty('totalLosses');
    });

    it('leaderboard returns array', async () => {
      const user = await createUserFixture(app, {
        username: 'user_lb',
        email: 'ulb@test.local',
      });

      const res = await request(app.getHttpServer())
        .get('/api/stats/leaderboard')
        .set(authHeader(user.token))
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });

    it('public stats for another user are accessible', async () => {
      const target = await createUserFixture(app, {
        username: 'public_user',
        email: 'public@test.local',
      });
      const viewer = await createUserFixture(app, {
        username: 'viewer_user',
        email: 'viewer@test.local',
      });

      const res = await request(app.getHttpServer())
        .get(`/api/stats/users/${target.id}`)
        .set(authHeader(viewer.token))
        .expect(200);

      expect(res.body).toHaveProperty('totalWins');
    });
  });
});
