import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { env } from "./env.js";

const client = postgres(env.databaseUrl);

export const db = drizzle(client);

export async function checkDatabaseConnection() {
  try {
    await client`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export async function closeDatabaseConnection() {
  await client.end({ timeout: 5 });
}
