import { Pool, PoolClient } from "pg";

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

// Ejecuta las consultas como el usuario indicado, para que apliquen las políticas RLS.
// Es la misma forma en que Supabase aplica RLS: el rol "authenticated" y el claim sub del JWT.
// Sin usuario (uid null) se ejecuta como "anon", que no tiene acceso a nada.
export async function conUsuario<T>(uid: string | null, fn: (q: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    if (uid) {
      await client.query("set local role authenticated");
      await client.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
    } else {
      await client.query("set local role anon");
    }
    const resultado = await fn(client);
    await client.query("commit");
    return resultado;
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}

// Código 42501: la base de datos rechazó la operación por permisos.
export function esSinPermiso(e: unknown): boolean {
  return (e as { code?: string })?.code === "42501";
}
