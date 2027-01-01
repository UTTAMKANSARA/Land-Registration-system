import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

const migrationUrl = process.env.DIRECT_URL || process.env.DATABASE_URL || '';

export default defineConfig({
  schema: './src/db/schema/index.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: {
    url: migrationUrl,
  },
  strict: true,
  verbose: true,
});
