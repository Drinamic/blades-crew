import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageService, MINIO_BUCKETS, MAX_IMAGE_SIZE_BYTES } from './storage.service';

/**
 * Mock del client MinIO.
 * Sostituisce la connessione reale per i test unitari.
 */
const minioClientMock = {
  putObject: jest.fn().mockResolvedValue({ etag: 'abc123' }),
  presignedPutObject: jest.fn().mockResolvedValue('http://minio/presigned-put?sig=xxx'),
  presignedGetObject: jest.fn().mockResolvedValue('http://minio/presigned-get?sig=xxx'),
  removeObject: jest.fn().mockResolvedValue(undefined),
  bucketExists: jest.fn().mockResolvedValue(true),
  makeBucket: jest.fn().mockResolvedValue(undefined),
};

// Patcha il costruttore Minio.Client prima dell'import del modulo
jest.mock('minio', () => ({
  Client: jest.fn().mockImplementation(() => minioClientMock),
}));

describe('StorageService', () => {
  let service: StorageService;

  const configMock = {
    get: jest.fn((key: string, def?: any) => {
      const map: Record<string, any> = {
        MINIO_ENDPOINT: 'localhost',
        MINIO_PORT: 9000,
        MINIO_USE_SSL: 'false',
        MINIO_ACCESS_KEY: 'minioadmin',
        MINIO_SECRET_KEY: 'minioadmin',
      };
      return map[key] ?? def;
    }),
    getOrThrow: jest.fn((key: string) => {
      const map: Record<string, string> = {
        MINIO_ACCESS_KEY: 'minioadmin',
        MINIO_SECRET_KEY: 'minioadmin',
      };
      if (!map[key]) throw new Error(`Missing config: ${key}`);
      return map[key];
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
        { provide: ConfigService, useValue: configMock },
      ],
    }).compile();

    service = module.get<StorageService>(StorageService);

    // Inizializza manualmente (onModuleInit normalmente chiamato da NestJS)
    await service.onModuleInit();
  });

  // ─── validateFile ─────────────────────────────────────────────────────────

  describe('validateFile', () => {
    it('accetta JPEG valido entro 8 MB', () => {
      const buf = Buffer.alloc(1024);
      expect(() => service.validateFile(buf, 'image/jpeg')).not.toThrow();
    });

    it('accetta PNG, WebP, GIF', () => {
      const buf = Buffer.alloc(100);
      expect(() => service.validateFile(buf, 'image/png')).not.toThrow();
      expect(() => service.validateFile(buf, 'image/webp')).not.toThrow();
      expect(() => service.validateFile(buf, 'image/gif')).not.toThrow();
    });

    it('lancia BadRequestException per MIME non consentito', () => {
      const buf = Buffer.alloc(100);
      expect(() => service.validateFile(buf, 'application/pdf')).toThrow(BadRequestException);
      expect(() => service.validateFile(buf, 'video/mp4')).toThrow(BadRequestException);
    });

    it('lancia BadRequestException se file supera 8 MB', () => {
      const buf = Buffer.alloc(MAX_IMAGE_SIZE_BYTES + 1);
      expect(() => service.validateFile(buf, 'image/jpeg')).toThrow(BadRequestException);
    });

    it('accetta file esattamente al limite di 8 MB', () => {
      const buf = Buffer.alloc(MAX_IMAGE_SIZE_BYTES);
      expect(() => service.validateFile(buf, 'image/jpeg')).not.toThrow();
    });
  });

  // ─── uploadBuffer ─────────────────────────────────────────────────────────

  describe('uploadBuffer', () => {
    it('carica il file e restituisce URL pubblica', async () => {
      const buf = Buffer.alloc(512);
      const result = await service.uploadBuffer(
        MINIO_BUCKETS.BLADES,
        buf,
        'image/jpeg',
        'test.jpg',
      );

      expect(result.url).toMatch(/^http:\/\/localhost:9000\/blades\//);
      expect(result.objectName).toMatch(/\.jpg$/);
      expect(result.bucket).toBe(MINIO_BUCKETS.BLADES);
      expect(minioClientMock.putObject).toHaveBeenCalledTimes(1);
    });

    it('lancia BadRequestException per MIME non consentito', async () => {
      await expect(
        service.uploadBuffer(MINIO_BUCKETS.BLADES, Buffer.alloc(100), 'text/html', 'x.html'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ─── generatePresignedPutUrl ──────────────────────────────────────────────

  describe('generatePresignedPutUrl', () => {
    it('restituisce uploadUrl, publicUrl e objectName', async () => {
      const result = await service.generatePresignedPutUrl(
        MINIO_BUCKETS.AVATARS,
        'avatar.png',
        300,
      );

      expect(result.uploadUrl).toContain('presigned-put');
      expect(result.publicUrl).toMatch(/^http:\/\/localhost:9000\/avatars\//);
      expect(result.objectName).toMatch(/\.png$/);
      expect(result.expiresIn).toBe(300);
    });
  });

  // ─── parsePublicUrl ───────────────────────────────────────────────────────

  describe('parsePublicUrl', () => {
    it('estrae bucket e objectName da URL pubblica valida', () => {
      const url = 'http://localhost:9000/blades/abc123.jpg';
      const result = service.parsePublicUrl(url);
      expect(result).toEqual({ bucket: 'blades', objectName: 'abc123.jpg' });
    });

    it('restituisce null per URL non riconoscibile', () => {
      expect(service.parsePublicUrl('https://cdn.example.com/img/test.jpg')).toBeNull();
      expect(service.parsePublicUrl('not-a-url')).toBeNull();
    });

    it('restituisce null per bucket non valido', () => {
      const url = 'http://localhost:9000/unknown-bucket/file.jpg';
      expect(service.parsePublicUrl(url)).toBeNull();
    });
  });

  // ─── delete / deleteByUrl ─────────────────────────────────────────────────

  describe('delete', () => {
    it('chiama removeObject con bucket e objectName corretti', async () => {
      await service.delete(MINIO_BUCKETS.BLADES, 'abc123.jpg');
      expect(minioClientMock.removeObject).toHaveBeenCalledWith('blades', 'abc123.jpg');
    });

    it('non lancia eccezione se removeObject fallisce', async () => {
      minioClientMock.removeObject.mockRejectedValueOnce(new Error('not found'));
      await expect(service.delete(MINIO_BUCKETS.BLADES, 'ghost.jpg')).resolves.not.toThrow();
    });
  });

  describe('deleteByUrl', () => {
    it('risolve URL pubblica ed elimina l\'oggetto corretto', async () => {
      await service.deleteByUrl('http://localhost:9000/avatars/user-avatar.png');
      expect(minioClientMock.removeObject).toHaveBeenCalledWith('avatars', 'user-avatar.png');
    });

    it('non fa nulla se l\'URL non è riconoscibile', async () => {
      await service.deleteByUrl('https://cdn.example.com/not-minio/file.jpg');
      expect(minioClientMock.removeObject).not.toHaveBeenCalled();
    });
  });

  // ─── buildPublicUrl ───────────────────────────────────────────────────────

  describe('buildPublicUrl', () => {
    it('costruisce URL http senza SSL', () => {
      const url = service.buildPublicUrl(MINIO_BUCKETS.BLADES, 'test.jpg');
      expect(url).toBe('http://localhost:9000/blades/test.jpg');
    });
  });
});
