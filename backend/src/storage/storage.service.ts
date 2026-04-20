import {
  Injectable,
  Logger,
  OnModuleInit,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';
import { randomUUID } from 'crypto';
import { extname } from 'path';

// ─── Bucket MinIO ─────────────────────────────────────────────────────────────

/**
 * Bucket MinIO disponibili.
 * Ogni bucket contiene un tipo specifico di asset.
 */
export const MINIO_BUCKETS = {
  BLADES: 'blades',
  RACKETS: 'rackets',
  TIPS: 'tips',
  AVATARS: 'avatars',
  BADGES: 'badges',
} as const;

export type MinioBucket = (typeof MINIO_BUCKETS)[keyof typeof MINIO_BUCKETS];

// ─── Tipi consentiti e limiti ─────────────────────────────────────────────────

/** MIME type consentiti per le immagini */
export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

/** Dimensione massima upload: 8 MB */
export const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024;

// ─── Risultato upload ────────────────────────────────────────────────────────

export interface UploadResult {
  /** URL pubblico dell'oggetto (usato come valore persistito nel DB) */
  url: string;
  /** Nome oggetto MinIO (es. "uuid.jpg") — usato per delete */
  objectName: string;
  bucket: MinioBucket;
}

export interface PresignedPutResult {
  /** URL firmata per upload diretto dal client */
  uploadUrl: string;
  /** URL pubblica finale dell'oggetto dopo l'upload */
  publicUrl: string;
  /** Nome oggetto da persistere nel DB dopo conferma upload */
  objectName: string;
  bucket: MinioBucket;
  /** Secondi di validità della presigned URL */
  expiresIn: number;
}

// ─── Service ──────────────────────────────────────────────────────────────────

/**
 * StorageService — layer MinIO globale.
 *
 * Responsabilità:
 * - Connessione e creazione bucket all'avvio
 * - Upload diretto buffer (multipart server-side)
 * - Presigned PUT URL per upload client-to-MinIO
 * - Presigned GET URL per accesso a oggetti privati
 * - Validazione MIME e dimensione file
 * - Delete singolo oggetto
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private client: Minio.Client;
  private endpoint: string;
  private port: number;
  private useSSL: boolean;
  /** URL base pubblica (es. "https://bladescrew.drinamic.it/storage"), senza trailing slash */
  private publicBaseUrl: string | undefined;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    this.endpoint = this.config.get<string>('MINIO_ENDPOINT', 'localhost');
    this.port = Number(this.config.get<number>('MINIO_PORT', 9000));
    this.useSSL = this.config.get<string>('MINIO_USE_SSL', 'false') === 'true';

    const rawPublicUrl = this.config.get<string>('MINIO_PUBLIC_URL');
    this.publicBaseUrl = rawPublicUrl?.replace(/\/+$/, ''); // rimuove trailing slash

    const accessKey = this.config.getOrThrow<string>('MINIO_ACCESS_KEY');
    const secretKey = this.config.getOrThrow<string>('MINIO_SECRET_KEY');

    this.client = new Minio.Client({
      endPoint: this.endpoint,
      port: this.port,
      useSSL: this.useSSL,
      accessKey,
      secretKey,
    });

    await this.ensureBuckets();
    this.logger.log('Connessione MinIO stabilita. Bucket pronti.');
  }

  // ─── Upload buffer (server-side) ─────────────────────────────────────────

  /**
   * Carica un file su MinIO direttamente dal buffer (upload server-side).
   * Valida MIME type e dimensione prima dell'upload.
   *
   * @param bucket - Bucket di destinazione
   * @param buffer - Contenuto del file
   * @param mimetype - MIME type (es. "image/jpeg")
   * @param originalFilename - Nome file originale (per estrarre l'estensione)
   * @returns URL pubblico + metadata dell'oggetto creato
   */
  async uploadBuffer(
    bucket: MinioBucket,
    buffer: Buffer,
    mimetype: string,
    originalFilename: string,
  ): Promise<UploadResult> {
    this.validateFile(buffer, mimetype);

    const objectName = this.generateObjectName(originalFilename);

    await this.client.putObject(bucket, objectName, buffer, buffer.length, {
      'Content-Type': mimetype,
    });

    const url = this.buildPublicUrl(bucket, objectName);
    this.logger.debug(`Upload completato: ${bucket}/${objectName}`);

    return { url, objectName, bucket };
  }

  // ─── Presigned PUT (upload diretto client → MinIO) ────────────────────────

  /**
   * Genera una presigned PUT URL per upload diretto dal frontend a MinIO.
   * Il client carica il file direttamente senza passare per il backend,
   * riducendo il traffico server.
   *
   * Flusso:
   *   1. Frontend chiama POST /api/upload/presign → ottiene uploadUrl + objectName
   *   2. Frontend fa PUT uploadUrl con il file (Content-Type header obbligatorio)
   *   3. Frontend conferma al backend (PATCH /api/blades/:id con { imageUrl })
   *      oppure il backend salva automaticamente via webhookposto.
   *
   * @param bucket - Bucket di destinazione
   * @param filename - Nome file originale (per estensione)
   * @param expiresIn - Secondi di validità (default: 300 = 5 minuti)
   */
  async generatePresignedPutUrl(
    bucket: MinioBucket,
    filename: string,
    expiresIn = 300,
  ): Promise<PresignedPutResult> {
    const objectName = this.generateObjectName(filename);

    const uploadUrl = await this.client.presignedPutObject(
      bucket,
      objectName,
      expiresIn,
    );

    const publicUrl = this.buildPublicUrl(bucket, objectName);

    return { uploadUrl, publicUrl, objectName, bucket, expiresIn };
  }

  // ─── Presigned GET (accesso lettura temporanea) ──────────────────────────

  /**
   * Genera una presigned GET URL per accesso temporaneo a un oggetto.
   * Utile se i bucket non sono pubblici.
   *
   * @param bucket - Bucket sorgente
   * @param objectName - Nome oggetto MinIO
   * @param expiresIn - Secondi di validità (default: 3600 = 1 ora)
   */
  async getPresignedGetUrl(
    bucket: MinioBucket,
    objectName: string,
    expiresIn = 3600,
  ): Promise<string> {
    return this.client.presignedGetObject(bucket, objectName, expiresIn);
  }

  // ─── Delete ───────────────────────────────────────────────────────────────

  /**
   * Elimina un oggetto da MinIO.
   * Non lancia eccezione se l'oggetto non esiste.
   */
  async delete(bucket: MinioBucket, objectName: string): Promise<void> {
    try {
      await this.client.removeObject(bucket, objectName);
      this.logger.debug(`Oggetto eliminato: ${bucket}/${objectName}`);
    } catch {
      this.logger.warn(`Eliminazione fallita (ignorata): ${bucket}/${objectName}`);
    }
  }

  /**
   * Elimina l'oggetto a partire dall'URL pubblico completo.
   * Usato per sostituire un'immagine esistente prima di caricare la nuova.
   */
  async deleteByUrl(url: string): Promise<void> {
    const parsed = this.parsePublicUrl(url);
    if (!parsed) return;
    await this.delete(parsed.bucket, parsed.objectName);
  }

  // ─── Validazione ─────────────────────────────────────────────────────────

  /**
   * Valida MIME type e dimensione del buffer.
   * Lancia BadRequestException se non valido.
   */
  validateFile(buffer: Buffer, mimetype: string): void {
    if (!ALLOWED_IMAGE_MIMES.has(mimetype)) {
      throw new BadRequestException(
        `Tipo file non supportato: ${mimetype}. Consentiti: JPEG, PNG, WebP, GIF.`,
      );
    }
    if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
      throw new BadRequestException(
        `File troppo grande: ${(buffer.length / 1024 / 1024).toFixed(1)} MB. Massimo: 8 MB.`,
      );
    }
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────

  /**
   * Costruisce l'URL pubblica di un oggetto MinIO.
   *
   * - Se MINIO_PUBLIC_URL è configurato, usa quello come base
   *   → es. "https://bladescrew.drinamic.it/storage/avatars/uuid.jpg"
   * - Altrimenti fallback all'endpoint interno (utile in sviluppo locale)
   *   → es. "http://localhost:9000/avatars/uuid.jpg"
   */
  buildPublicUrl(bucket: MinioBucket, objectName: string): string {
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl}/${bucket}/${objectName}`;
    }
    const protocol = this.useSSL ? 'https' : 'http';
    return `${protocol}://${this.endpoint}:${this.port}/${bucket}/${objectName}`;
  }

  /**
   * Estrae bucket e objectName da un URL pubblico MinIO.
   * Supporta sia il formato pubblico (con path prefix da MINIO_PUBLIC_URL)
   * sia il vecchio formato interno (http://minio:9000/bucket/file).
   * Restituisce null se l'URL non è riconoscibile o il bucket non è valido.
   */
  parsePublicUrl(url: string): { bucket: MinioBucket; objectName: string } | null {
    try {
      const parsed = new URL(url);
      let parts = parsed.pathname.split('/').filter(Boolean);

      // Se MINIO_PUBLIC_URL ha un path prefix (es. /storage), strippalo
      // così sia gli URL pubblici che quelli interni vengono gestiti uniformemente
      if (this.publicBaseUrl) {
        const basePath = new URL(this.publicBaseUrl).pathname; // es. "/storage"
        const baseParts = basePath.split('/').filter(Boolean);  // ["storage"]
        if (
          baseParts.length > 0 &&
          parts.slice(0, baseParts.length).join('/') === baseParts.join('/')
        ) {
          parts = parts.slice(baseParts.length);
        }
      }

      if (parts.length < 2) return null;

      const bucket = parts[0] as MinioBucket;
      const objectName = parts.slice(1).join('/');

      if (!Object.values(MINIO_BUCKETS).includes(bucket)) return null;
      return { bucket, objectName };
    } catch {
      return null;
    }
  }

  /** Genera un nome oggetto univoco mantenendo l'estensione originale */
  private generateObjectName(filename: string): string {
    const ext = extname(filename).toLowerCase() || '.jpg';
    return `${randomUUID()}${ext}`;
  }

  /**
   * Crea i bucket necessari se non esistono.
   * Chiamato automaticamente all'inizializzazione del modulo.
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
