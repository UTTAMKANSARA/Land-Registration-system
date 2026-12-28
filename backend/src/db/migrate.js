import postgres from "postgres";
import "dotenv/config";

const sql = postgres(process.env.DATABASE_URL);

async function migrate() {
  try {
    console.log("Connecting to PostgreSQL database...");

    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(150) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        mobile VARCHAR(15) UNIQUE,
        aadhaar_hash VARCHAR(64) UNIQUE,
        password_hash VARCHAR(255),
        google_id VARCHAR(255),
        auth_provider VARCHAR(50) DEFAULT 'local',
        role VARCHAR(30) NOT NULL DEFAULT 'CITIZEN',
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `;

    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255);`;
    await sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(50) DEFAULT 'local';`;
    await sql`ALTER TABLE users ALTER COLUMN mobile DROP NOT NULL;`;
    await sql`ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;`;

    console.log("SUCCESS: Database schema columns updated successfully!");
    await sql.end();
    process.exit(0);
  } catch (error) {
    console.error("Migration failed:", error);
    await sql.end().catch(() => {});
    process.exit(1);
  }
}

migrate();
