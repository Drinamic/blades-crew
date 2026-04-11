import request from 'supertest';
import { INestApplication } from '@nestjs/common';

export interface TestUser {
  id: string;
  username: string;
  email: string;
  password: string;
  token: string;
}

/**
 * Registers a new user and returns their JWT token + profile data.
 */
export async function registerUser(
  app: INestApplication,
  opts: { username: string; email: string; password: string },
): Promise<TestUser> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/register')
    .send(opts)
    .expect(201);

  const { accessToken, user } = res.body as { accessToken: string; user: { id: string } };

  return {
    id: user.id,
    username: opts.username,
    email: opts.email,
    password: opts.password,
    token: accessToken,
  };
}

/**
 * Logs in an existing user and returns a fresh JWT token.
 */
export async function loginUser(
  app: INestApplication,
  identifier: string,
  password: string,
): Promise<string> {
  const res = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ identifier, password })
    .expect(201);

  return (res.body as { accessToken: string }).accessToken;
}

/**
 * Registers a test admin user. In the test DB, the first SUPER_ADMIN is seeded
 * directly via Prisma in fixtures; this helper registers a plain USER that can be
 * promoted if needed.
 */
export function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}
