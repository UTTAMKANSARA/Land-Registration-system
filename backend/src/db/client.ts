import postgres from 'postgres';
import { env } from '../config/env.js';

let clientInstance: postgres.Sql | null = null;

function resolveSslOption(): 'require' | false {
  if (env.DB_SSL === 'false') {
    return false;
  }

  if (env.DB_SSL === 'true' || env.DB_SSL === 'require') {
    return 'require';
  }

  // Enable SSL by default for Supabase / non-local hosts and production
  const url = env.DATABASE_URL ?? '';
  const isLocal = url.includes('localhost') || url.includes('127.0.0.1');
  if (env.NODE_ENV === 'production' || url.includes('supabase.') || !isLocal) {
    return 'require';
  }

  return false;
}

export function getSqlClient(): postgres.Sql {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not configured');
  }

  if (!clientInstance) {
    clientInstance = postgres(env.DATABASE_URL, {
      max: env.DB_POOL_MAX,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: resolveSslOption(),
      // Required for Supabase PgBouncer transaction pooling mode
      prepare: false,
    });
  }

  return clientInstance;
}

export async function checkDatabaseConnection(): Promise<boolean> {
  if (!env.DATABASE_URL) {
    return false;
  }

  try {
    const client = getSqlClient();
    await client`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export async function closeDatabaseConnection(): Promise<void> {
  if (clientInstance) {
    const toClose = clientInstance;
    clientInstance = null;
    await toClose.end({ timeout: 5 });
  }
}
