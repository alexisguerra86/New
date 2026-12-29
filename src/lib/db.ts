import { Pool } from "pg";

// Un solo pool por proceso. En desarrollo, Next recarga módulos; se reutiliza en globalThis.
const globalForDb = globalThis as unknown as { pool?: Pool };

export function getPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("Falta DATABASE_URL. Revisa .env.example.");
  }
  if (!globalForDb.pool) {
    globalForDb.pool = new Pool({ connectionString: url, max: 5 });
  }
  return globalForDb.pool;
}
