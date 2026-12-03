import { getDatabase } from "@netlify/database";

type Q = (text: string, params?: unknown[]) => Promise<any[]>;
let q: Q | null | undefined;

function make(): Q | null {
  const local = process.env.DATABASE_URL;
  try {
    const db: any = getDatabase(local ? { connectionString: local } : {});
    return async (text, params = []) => {
      const r: any = await db.sql.unsafe(text, params as any[]);
      return Array.isArray(r) ? r : r?.rows ?? [];
    };
  } catch {
    return null;
  }
}

const timeout = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, r) => setTimeout(() => r(new Error(`db timeout ${ms}ms`)), ms))]);

export function hasDb() { if (q === undefined) q = make(); return !!q; }

export async function sql(text: string, params: unknown[] = [], ms = 5000): Promise<any[]> {
  if (q === undefined) q = make();
  if (!q) throw new Error("no database");
  return timeout(q(text, params), ms);
}

export async function trySql(text: string, params: unknown[] = [], ms = 5000): Promise<any[] | null> {
  try { return await sql(text, params, ms); } catch (e) { if (hasDb()) console.error("db:", (e as Error).message); return null; }
}
