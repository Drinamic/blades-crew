import { IsIn, IsString, MinLength } from 'class-validator';
import { MINIO_BUCKETS } from '../../storage/storage.service';
import type { MinioBucket } from '../../storage/storage.service';

const BUCKET_VALUES = Object.values(MINIO_BUCKETS) as MinioBucket[];

/**
 * DTO per la generazione di presigned PUT URL.
 *
 * Il client deve specificare:
 * - bucket: destinazione (blades | rackets | tips | avatars | badges)
 * - filename: nome file originale (solo per estrarre l'estensione)
 * - contentType: MIME type che sarà usato nell'header Content-Type della PUT
 */
export class PresignRequestDto {
  @IsIn(BUCKET_VALUES, {
    message: `bucket deve essere uno di: ${BUCKET_VALUES.join(', ')}`,
  })
  bucket: MinioBucket;

  @IsString()
  @MinLength(1)
  filename: string;

  @IsString()
  @MinLength(1)
  contentType: string;
}
