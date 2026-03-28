import * as request from 'supertest';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from './setup/test-app';
import { cleanDatabase } from './setup/database';
import { createUserFixture } from './helpers/fixtures';
import { authHeader, TestUser } from './helpers/auth.helper';
import { MockStorageService } from './mocks/storage.mock';
import { StorageService } from '../../src/storage/storage.service';

describe('Storage / MinIO (integration)', () => {
  let app: INestApplication;
  let user: TestUser;
  let mockStorage: MockStorageService;

  beforeAll(async () => {
    app = await createTestApp();
    await cleanDatabase(app);

    user = await createUserFixture(app, { username: 'storage_user', email: 'storage@test.local' });
    mockStorage = app.get<MockStorageService>(StorageService as any);
  });

  afterAll(async () => {
    await cleanDatabase(app);
    await app.close();
  });

  beforeEach(() => {
    mockStorage.clearUploads();
  });

  // ─── Upload via HTTP multipart ─────────────────────────────────────────────

  describe('POST /api/upload/blade', () => {
    it('uploads a blade image and returns placeholder URL', async () => {
      const fakeImage = Buffer.from('fake-image-data');

      const res = await request(app.getHttpServer())
        .post('/api/upload/blade')
        .set(authHeader(user.token))
        .attach('file', fakeImage, { filename: 'blade.png', contentType: 'image/png' })
        .expect(201);

      expect(res.body).toHaveProperty('url');
      expect(typeof res.body.url).toBe('string');
    });
  });

  describe('POST /api/upload/racket', () => {
    it('uploads a racket image and returns URL', async () => {
      const fakeImage = Buffer.from('fake-racket-data');

      const res = await request(app.getHttpServer())
        .post('/api/upload/racket')
        .set(authHeader(user.token))
        .attach('file', fakeImage, { filename: 'racket.png', contentType: 'image/png' })
        .expect(201);

      expect(res.body).toHaveProperty('url');
    });
  });

  describe('POST /api/upload/bit', () => {
    it('uploads a bit/tip image and returns URL', async () => {
      const fakeImage = Buffer.from('fake-bit-data');

      const res = await request(app.getHttpServer())
        .post('/api/upload/bit')
        .set(authHeader(user.token))
        .attach('file', fakeImage, { filename: 'bit.png', contentType: 'image/png' })
        .expect(201);

      expect(res.body).toHaveProperty('url');
    });
  });

  describe('POST /api/upload/avatar', () => {
    it('uploads an avatar image and returns URL', async () => {
      const fakeImage = Buffer.from('fake-avatar-data');

      const res = await request(app.getHttpServer())
        .post('/api/upload/avatar')
        .set(authHeader(user.token))
        .attach('file', fakeImage, { filename: 'avatar.png', contentType: 'image/png' })
        .expect(201);

      expect(res.body).toHaveProperty('url');
    });
  });

  // ─── MockStorageService behaviour ────────────────────────────────────────

  describe('MockStorageService', () => {
    it('uploadBuffer returns placeholder URL with bucket name', async () => {
      const result = await mockStorage.uploadBuffer(
        'blades',
        Buffer.from('test'),
        'test-blade.png',
        'image/png',
      );

      expect(result.url).toContain('via.placeholder.com');
      expect(result.url).toContain('blades');
      expect(result.bucket).toBe('blades');
      expect(result.objectName).toBeTruthy();
    });

    it('getPresignedPutUrl returns mock upload URL', async () => {
      const result = await mockStorage.getPresignedPutUrl('avatars', 'avatar.jpg', 'image/jpeg');

      expect(result.uploadUrl).toContain('mock=1');
      expect(result.publicUrl).toContain('via.placeholder.com');
      expect(result.expiresIn).toBe(3600);
    });

    it('records uploads so tests can assert on them', async () => {
      await mockStorage.uploadBuffer('rackets', Buffer.from('data'), 'racket.webp', 'image/webp');
      expect(mockStorage.uploads).toHaveLength(1);
      expect(mockStorage.uploads[0]).toMatchObject({ bucket: 'rackets', originalName: 'racket.webp' });
    });

    it('URL saved in DB is the placeholder URL returned by mock', async () => {
      const result = await mockStorage.uploadBuffer('blades', Buffer.from('x'), 'img.png', 'image/png');
      // The URL returned by the mock is what the service would store in the DB
      expect(result.url).toMatch(/^https?:\/\//);
    });
  });

  // ─── Authentication guard ─────────────────────────────────────────────────

  describe('Upload authentication', () => {
    it('rejects upload without token', async () => {
      await request(app.getHttpServer())
        .post('/api/upload/blade')
        .attach('file', Buffer.from('x'), { filename: 'blade.png', contentType: 'image/png' })
        .expect(401);
    });
  });
});
