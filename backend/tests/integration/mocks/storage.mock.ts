import { Injectable } from '@nestjs/common';
import type { MinioBucket, UploadResult, PresignedPutResult } from '../../../src/storage/storage.service';

/**
 * Mock for StorageService.
 * Returns deterministic placeholder URLs instead of uploading to MinIO.
 * This allows storage-related tests to run without a live MinIO instance.
 */
@Injectable()
export class MockStorageService {
  /** Recorded upload calls for assertions. */
  readonly uploads: Array<{ bucket: MinioBucket; originalName: string }> = [];

  async uploadBuffer(
    bucket: MinioBucket,
    buffer: Buffer,
    originalName: string,
    _mimeType: string,
  ): Promise<UploadResult> {
    this.uploads.push({ bucket, originalName });
    const objectName = `mock-${Date.now()}-${originalName}`;
    return {
      url: `https://via.placeholder.com/150?text=${encodeURIComponent(bucket)}`,
      objectName,
      bucket,
    };
  }

  async getPresignedPutUrl(
    bucket: MinioBucket,
    originalName: string,
    _mimeType: string,
  ): Promise<PresignedPutResult> {
    const objectName = `mock-${Date.now()}-${originalName}`;
    return {
      uploadUrl: `http://localhost:9001/${bucket}/${objectName}?mock=1`,
      publicUrl: `https://via.placeholder.com/150?text=${encodeURIComponent(bucket)}`,
      objectName,
      bucket,
      expiresIn: 3600,
    };
  }

  async deleteObject(_bucket: MinioBucket, _objectName: string): Promise<void> {
    // no-op
  }

  async deleteByUrl(_url: string): Promise<void> {
    // no-op
  }

  async getPublicUrl(bucket: MinioBucket, objectName: string): Promise<string> {
    return `https://via.placeholder.com/150?text=${encodeURIComponent(bucket)}&object=${objectName}`;
  }

  clearUploads(): void {
    this.uploads.length = 0;
  }
}
