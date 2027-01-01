import type { Readable } from 'node:stream';

export type StorageProviderType = 'LOCAL' | 'PRIVATE_STORAGE' | 'IPFS';

export interface StorageUploadInput {
  buffer: Buffer;
  extension: string;
  mimeType: string;
}

export interface StorageUploadResult {
  provider: StorageProviderType;
  storageReference: string;
}

export interface StorageProviderAdapter {
  readonly provider: StorageProviderType;
  upload(input: StorageUploadInput): Promise<StorageUploadResult>;
  download(storageReference: string): Promise<Readable>;
  delete(storageReference: string): Promise<void>;
  exists(storageReference: string): Promise<boolean>;
}
