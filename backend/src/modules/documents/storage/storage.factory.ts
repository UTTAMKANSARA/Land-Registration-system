import { env } from '../../../config/env.js';
import { AppError } from '../../../middleware/error.middleware.js';
import { LocalStorageAdapter } from './local.storage.js';
import type { StorageProviderAdapter } from './storage.interface.js';

let adapterInstance: StorageProviderAdapter | null = null;

function createDefaultAdapter(): StorageProviderAdapter {
  if (env.DOCUMENT_STORAGE_PROVIDER === 'LOCAL') {
    if (env.NODE_ENV === 'production') {
      throw new AppError(
        'LOCAL document storage is disabled in production. Configure a private object storage or IPFS adapter.',
        500,
        'STORAGE_NOT_CONFIGURED',
      );
    }

    return new LocalStorageAdapter(env.DOCUMENT_STORAGE_PATH);
  }

  // Fail safely rather than silently falling back to an insecure local path.
  throw new AppError(
    `Document storage provider "${env.DOCUMENT_STORAGE_PROVIDER}" is not configured yet.`,
    500,
    'STORAGE_NOT_CONFIGURED',
  );
}

export function getStorageAdapter(): StorageProviderAdapter {
  if (!adapterInstance) {
    adapterInstance = createDefaultAdapter();
  }
  return adapterInstance;
}

export function setStorageAdapter(customAdapter: StorageProviderAdapter): void {
  adapterInstance = customAdapter;
}

export function resetStorageAdapter(): void {
  adapterInstance = null;
}
