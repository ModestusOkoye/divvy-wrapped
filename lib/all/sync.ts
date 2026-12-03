import { sql, trySql, hasDb } from "../db";
import { CATEGORY_OF, type PlatformId, type PlatformResult } from "./types";

export type Row = { raw_id: string; time: number; inUsd: number; outUsd: number; outcome: string; label: string; data?: any };
export type SyncCtx = { cursor: any; rows: Row[] };
export type ReaderOut = PlatformResult & { _rows?: Row[]; _cursor?: any };

const FRESH_MS = 15 * 60_000;
const chainOf = (w: string) => (w.startsWith("0x") ? "evm" : "solana");

export function strip(r: ReaderOut): PlatformResult {
  const { _rows, _cursor, ...rest } = r;
  return rest;
}

export async function touchWallets(addrs: string[]) {
  if (!hasDb() || !addrs.length) return;
  await trySql(
    `INSERT INTO wallets (address, chain, last_refreshed) SELECT a, c, now() FROM unnest($1::text[], $2::text[]) AS t(a, c)
     ON CONFLICT (address) DO UPDATE SET last_refreshed = now()`,
    [addrs, addrs.map(chainOf)],
  );
}

async function loadRows(wallet: string, platform: PlatformId): Promise<Row[]> {
  const rs = await sql(
    `SELECT raw_id, extract(epoch from ts)::bigint AS t, amount_in_usd::float8 AS i, amount_out_usd::float8 AS o, outcome, label, data
     FROM bets WHERE wallet = $1 AND platform = $2 ORDER BY ts DESC`,
    [wallet, platform], 8000,
  );
  return rs.map((r) => ({ raw_id: r.raw_id, time: Number(r.t), inUsd: Number(r.i), outUsd: Number(r.o), outcome: r.outcome, label: r.label, data: r.data }));
}

async function saveRows(wallet: string, platform: PlatformId, rows0: Row[]) {
  const rows = [...new Map(rows0.map((r) => [r.raw_id, r])).values()];
  for (let i = 0; i < rows.length; i += 500) {
    const ch = rows.slice(i, i + 500);
    await sql(
      `INSERT INTO bets (wallet, platform, category, ts, amount_in_usd, amount_out_usd, outcome, label, raw_id, data)
       SELECT $1, $2, $3, to_timestamp(t), i, o, oc, l, r, d::jsonb
       FROM unnest($4::float8[], $5::numeric[], $6::numeric[], $7::text[], $8::text[], $9::text[], $10::text[]) AS x(t, i, o, oc, l, r, d)
       ON CONFLICT (raw_id) DO UPDATE SET amount_in_usd = EXCLUDED.amount_in_usd, amount_out_usd = EXCLUDED.amount_out_usd, outcome = EXCLUDED.outcome, label = EXCLUDED.label, data = EXCLUDED.data`,
      [wallet, platform, CATEGORY_OF[platform], ch.map((r) => r.time), ch.map((r) => r.inUsd), ch.map((r) => r.outUsd), ch.map((r) => r.outcome), ch.map((r) => r.label?.slice(0, 300) ?? null), ch.map((r) => r.raw_id), ch.map((r) => (r.data === undefined ? null : JSON.stringify(r.data)))],
      10000,
    );
  }
}

export async function synced(platform: PlatformId, wallet: string, run: (ctx: SyncCtx | null) => Promise<ReaderOut>, opts: { incremental?: boolean; fresh?: boolean } = {}): Promise<PlatformResult> {
  if (!hasDb()) return strip(await run(null));
  const st = (await trySql(`SELECT cursor, status, result, extract(epoch from synced_at) * 1000 AS at FROM sync_state WHERE wallet = $1 AND platform = $2`, [wallet, platform], 3000))?.[0] ?? null;
  if (!opts.fresh && st?.result && st.status !== "error" && Date.now() - Number(st.at) < FRESH_MS) return st.result as PlatformResult;
  let ctx: SyncCtx | null = null;
  if (opts.incremental) {
    try { ctx = { cursor: st?.cursor ?? null, rows: st?.cursor ? await loadRows(wallet, platform) : [] }; }
    catch { ctx = { cursor: null, rows: [] }; }
  }
  const out = await run(ctx);
  const res = strip(out);
  if (res.status === "error") return st?.result && st.status === "ok" ? (st.result as PlatformResult) : res;
  try {
    if (out._rows?.length) await saveRows(wallet, platform, out._rows);
    const lastTs = out._rows?.length ? Math.max(...out._rows.map((r) => r.time)) : null;
    await sql(
      `INSERT INTO sync_state (wallet, platform, cursor, last_ts, status, result, synced_at) VALUES ($1, $2, $3::jsonb, to_timestamp($4), $5, $6::jsonb, now())
       ON CONFLICT (wallet, platform) DO UPDATE SET cursor = EXCLUDED.cursor, last_ts = GREATEST(sync_state.last_ts, EXCLUDED.last_ts), status = EXCLUDED.status, result = EXCLUDED.result, synced_at = now()`,
      [wallet, platform, JSON.stringify(out._cursor ?? st?.cursor ?? null), lastTs, res.status, JSON.stringify(res)],
      8000,
    );
  } catch (e) { console.error("sync save:", (e as Error).message); }
  return res;
}
