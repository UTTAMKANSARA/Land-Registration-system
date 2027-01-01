import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { checkDatabaseConnection, closeDatabaseConnection, getSqlClient } from './client.js';
import * as schema from './schema/index.js';

let dbInstance: PostgresJsDatabase<typeof schema> | null = null;

export function getDb(): PostgresJsDatabase<typeof schema> {
  if (!dbInstance) {
    dbInstance = drizzle(getSqlClient(), { schema });
  }

  return dbInstance;
}

export { checkDatabaseConnection, closeDatabaseConnection, schema };
