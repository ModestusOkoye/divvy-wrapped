import { store } from "./store";
import { hasDb, sql, trySql } from "./db";

export type Scope = "all" | "all-demo" | "all-test" | "divvy";
const BLOB_PREFIX: Record<Scope, string> = { all: "lball/", "all-demo": "lbdemo/", "all-test": "lbtest/", divvy: "lb/" };
type Cols = { sol?: string | null; evm?: string | null; bets?: number; volumeUsd?: number; pnlUsd?: number; bestWinUsd?: number; pulls?: number; categories?: number; platforms?: number; personality?: string | null; updatedAt?: string };

async function blobList(scope: Scope): Promise<{ key: string; entry: any }[]> {
  const s = await store(); const keys = await s.list(BLOB_PREFIX[scope]); const out: { key: string; entry: any }[] = [];
  for (let i = 0; i < keys.length; i += 50) {
    const got = await Promise.all(keys.slice(i, i + 50).map(async (k) => ({ key: k.slice(BLOB_PREFIX[scope].length), entry: await s.get(k).catch(() => null) })));
    out.push(...got.filter((g) => g.entry));
  }
  return out;
}

async function upsertMany(scope: Scope, rows: { key: string; entry: any; cols: Cols }[]) {
  for (let i = 0; i < rows.length; i += 200) {
    const ch = rows.slice(i, i + 200);
    await sql(
      `INSERT INTO leaderboard (scope, key, sol, evm, bets, volume_usd, pnl_usd, best_win_usd, pulls, categories, platforms, personality, entry, updated_at)
       SELECT $1, k, s, e, b, v, p, bw, pu, c, pl, pe, en::jsonb, coalesce(u::timestamptz, now())
       FROM unnest($2::text[], $3::text[], $4::text[], $5::int[], $6::numeric[], $7::numeric[], $8::numeric[], $9::int[], $10::int[], $11::int[], $12::text[], $13::text[], $14::text[]) AS x(k, s, e, b, v, p, bw, pu, c, pl, pe, en, u)
       ON CONFLICT (scope, key) DO UPDATE SET sol = EXCLUDED.sol, evm = EXCLUDED.evm, bets = EXCLUDED.bets, volume_usd = EXCLUDED.volume_usd, pnl_usd = EXCLUDED.pnl_usd, best_win_usd = EXCLUDED.best_win_usd,
         pulls = EXCLUDED.pulls, categories = EXCLUDED.categories, platforms = EXCLUDED.platforms, personality = EXCLUDED.personality, entry = EXCLUDED.entry, updated_at = EXCLUDED.updated_at`,
      [scope, ch.map((r) => r.key), ch.map((r) => r.cols.sol ?? null), ch.map((r) => r.cols.evm ?? null), ch.map((r) => Math.round(r.cols.bets ?? 0)), ch.map((r) => r.cols.volumeUsd ?? 0), ch.map((r) => r.cols.pnlUsd ?? 0), ch.map((r) => r.cols.bestWinUsd ?? 0),
        ch.map((r) => Math.round(r.cols.pulls ?? 0)), ch.map((r) => r.cols.categories ?? 0), ch.map((r) => r.cols.platforms ?? 0), ch.map((r) => r.cols.personality ?? null), ch.map((r) => JSON.stringify(r.entry)), ch.map((r) => r.cols.updatedAt ?? null)],
      10000,
    );
  }
}

const migrated = new Set<Scope>();
async function migrate(scope: Scope, colsOf: (e: any) => Cols) {
  if (migrated.has(scope)) return;
  const flag = `blobs-migrated:${scope}`;
  const done = await sql(`SELECT 1 FROM app_meta WHERE key = $1`, [flag], 3000);
  if (!done.length) {
    const list = await blobList(scope).catch(() => []);
    if (list.length) await upsertMany(scope, list.map((x) => ({ ...x, cols: colsOf(x.entry) })));
    await sql(`INSERT INTO app_meta (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO NOTHING`, [flag, JSON.stringify({ rows: list.length, at: new Date().toISOString() })], 3000);
  }
  migrated.add(scope);
}

export async function lbPut(scope: Scope, key: string, entry: any, cols: Cols) {
  if (hasDb()) { try { await upsertMany(scope, [{ key, entry, cols }]); return; } catch (e) { console.error("lb put:", (e as Error).message); } }
  await (await store()).set(`${BLOB_PREFIX[scope]}${key}`, entry).catch(() => {});
}

export async function lbGet(scope: Scope, key: string, colsOf: (e: any) => Cols): Promise<any | null> {
  if (hasDb()) {
    try { await migrate(scope, colsOf); const r = await sql(`SELECT entry FROM leaderboard WHERE scope = $1 AND key = $2`, [scope, key], 3000); return r[0]?.entry ?? null; }
    catch (e) { console.error("lb get:", (e as Error).message); }
  }
  return (await store()).get(`${BLOB_PREFIX[scope]}${key}`).catch(() => null);
}

export async function lbList(scope: Scope, colsOf: (e: any) => Cols): Promise<any[]> {
  if (hasDb()) {
    try { await migrate(scope, colsOf); const r = await sql(`SELECT entry FROM leaderboard WHERE scope = $1`, [scope], 8000); return r.map((x) => x.entry); }
    catch (e) { console.error("lb list:", (e as Error).message); }
  }
  return (await blobList(scope)).map((x) => x.entry);
}

export async function dbStatus() {
  if (!hasDb()) return { db: "none" };
  const r = await trySql(`SELECT (SELECT count(*) FROM wallets)::int AS wallets, (SELECT count(*) FROM bets)::int AS bets, (SELECT count(*) FROM sync_state)::int AS syncs, (SELECT count(*) FROM wrap_cache)::int AS wraps, (SELECT count(*) FROM leaderboard)::int AS leaderboard`, [], 4000);
  return r ? { db: "ok", ...r[0] } : { db: "error" };
}

export async function lbDelete(scope: Scope, keys: string[] | "all") {
  let n = 0;
  if (hasDb()) {
    const r = keys === "all" ? await sql(`DELETE FROM leaderboard WHERE scope = $1 RETURNING key`, [scope], 8000) : await sql(`DELETE FROM leaderboard WHERE scope = $1 AND key = ANY($2::text[]) RETURNING key`, [scope, keys], 8000);
    n = r.length;
    await sql(`INSERT INTO app_meta (key, value) VALUES ($1, '{}'::jsonb) ON CONFLICT (key) DO NOTHING`, [`blobs-migrated:${scope}`], 3000);
  }
  const s = await store();
  const ks = keys === "all" ? (await s.list(BLOB_PREFIX[scope]).catch(() => [] as string[])) : keys.map((k) => BLOB_PREFIX[scope] + k);
  await Promise.all(ks.map((k) => s.delete(k).catch(() => {})));
  return n;
}
