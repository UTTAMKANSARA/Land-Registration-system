import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { AppError } from '../../../middleware/error.middleware.js';
import type {
  StorageProviderAdapter,
  StorageUploadInput,
  StorageUploadResult,
} from './storage.interface.js';

const STORAGE_REF_REGEX = /^documents\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|jpeg|png)$/i;

/**
 * Private local filesystem storage adapter for development/testing.
 * - Never stores files under original user filenames.
 * - Never exposes absolute filesystem paths in storage references.
 * - Enforces strict path traversal protection.
 */
export class LocalStorageAdapter implements StorageProviderAdapter {
  public readonly provider = 'LOCAL' as const;
  private readonly baseDir: string;

  constructor(storageRootDir: string) {
    this.baseDir = path.resolve(storageRootDir);
  }

  private resolveSafePath(storageReference: string): string {
    if (!STORAGE_REF_REGEX.test(storageReference)) {
      throw new AppError('Invalid storage reference format', 400, 'INVALID_STORAGE_REFERENCE');
    }

    const resolved = path.resolve(this.baseDir, storageReference);
    const normalizedBase = this.baseDir.endsWith(path.sep)
      ? this.baseDir
      : `${this.baseDir}${path.sep}`;

    if (!resolved.startsWith(normalizedBase)) {
      throw new AppError('Invalid storage path', 400, 'INVALID_STORAGE_REFERENCE');
    }

    return resolved;
  }

  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    const cleanExt = input.extension.replace(/^\./, '').toLowerCase();
    const storageReference = `documents/${randomUUID()}.${cleanExt}`;
    const targetPath = this.resolveSafePath(storageReference);

    await fsp.mkdir(path.dirname(targetPath), { recursive: true });
    await fsp.writeFile(targetPath, input.buffer, { flag: 'wx' });

    return {
      provider: this.provider,
      storageReference,
    };
  }

  async exists(storageReference: string): Promise<boolean> {
    const targetPath = this.resolveSafePath(storageReference);
    try {
      await fsp.access(targetPath, fs.constants.R_OK);
      return true;
    } catch {
      return false;
    }
  }

  async download(storageReference: string): Promise<Readable> {
    const targetPath = this.resolveSafePath(storageReference);
    try {
      await fsp.access(targetPath, fs.constants.R_OK);
    } catch {
      throw new AppError('Stored document file could not be found', 404, 'DOCUMENT_FILE_MISSING');
    }

    return fs.createReadStream(targetPath);
  }

  async delete(storageReference: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageReference);
    try {
      await fsp.unlink(targetPath);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== 'ENOENT') {
        throw error;
      }
    }
  }
}
