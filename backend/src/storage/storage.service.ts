import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';

/**
 * Bucket MinIO predefiniti.
 * - blades: immagini blade
 * - rackets: immagini racket
 * - bits: immagini tip/bit
 * - avatars: avatar utenti e immagini badge
 */
export const MINIO_BUCKETS = {
  BLADES: 'blades',
  RACKETS: 'rackets',
  BITS: 'bits',
  AVATARS: 'avatars',
} as const;

export type MinioBucket = (typeof MINIO_BUCKETS)[keyof typeof MINIO_BUCKETS];

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private client: Minio.Client;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    const endpoint = this.config.get<string>('MINIO_ENDPOINT', 'localhost');
    const port = this.config.get<number>('MINIO_PORT', 9000);
    const accessKey = this.config.getOrThrow<string>('MINIO_ACCESS_KEY');
    const secretKey = this.config.getOrThrow<string>('MINIO_SECRET_KEY');
    const useSSL = this.config.get<string>('MINIO_USE_SSL', 'false') === 'true';

    this.client = new Minio.Client({
      endPoint: endpoint,
      port,
      useSSL,
      accessKey,
      secretKey,
    });

    await this.ensureBuckets();
    this.logger.log('Connessione MinIO stabilita. Bucket pronti.');
  }

  /**
   * Carica un file su MinIO e restituisce l'URL pubblico.
   *
   * @param bucket - Bucket di destinazione
   * @param objectName - Nome oggetto (es. `blades/uuid.jpg`)
   * @param buffer - Contenuto del file
   * @param mimetype - MIME type (es. `image/jpeg`)
   */
  async upload(
    bucket: MinioBucket,
    objectName: string,
    buffer: Buffer,
    mimetype: string,
  ): Promise<string> {
    await this.client.putObject(bucket, objectName, buffer, buffer.length, {
      'Content-Type': mimetype,
    });

    return this.getPublicUrl(bucket, objectName);
  }

  /**
   * Genera URL con firma temporanea per accesso a oggetti privati.
   * Scadenza default: 1 ora.
   */
  async getPresignedUrl(
    bucket: MinioBucket,
    objectName: string,
    expirySeconds = 3600,
  ): Promise<string> {
    return this.client.presignedGetObject(bucket, objectName, expirySeconds);
  }

  /** Elimina un oggetto da MinIO */
  async delete(bucket: MinioBucket, objectName: string): Promise<void> {
    await this.client.removeObject(bucket, objectName);
  }

  // ─── Helpers privati ────────────────────────────────────────────────────────

  private getPublicUrl(bucket: MinioBucket, objectName: string): string {
    const endpoint = this.config.get<string>('MINIO_ENDPOINT', 'localhost');
    const port = this.config.get<number>('MINIO_PORT', 9000);
    return `http://${endpoint}:${port}/${bucket}/${objectName}`;
  }

  /**
   * Crea i bucket necessari se non esistono già.
   * Chiamato automaticamente all'avvio del modulo.
   */
  private async ensureBuckets(): Promise<void> {
    const buckets = Object.values(MINIO_BUCKETS);

    await Promise.all(
      buckets.map(async (bucket) => {
        const exists = await this.client.bucketExists(bucket);
        if (!exists) {
          await this.client.makeBucket(bucket, 'eu-west-1');
          this.logger.log(`Bucket MinIO creato: ${bucket}`);
        }
      }),
    );
  }
}
