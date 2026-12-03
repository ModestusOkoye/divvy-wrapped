import { findPda, u64le, b58, disc } from "./sol";
import { in2026, r2, monthOf, bump, topN, empty, Y0, Y1 } from "./types";
import type { ReaderOut, SyncCtx, Row } from "./sync";
import IDX from "./closer-index.json";
import { store } from "../store";

const PROGRAM = "CLoseukDtTCoUe5ECMjiLABYTCtC94qJz9LpN8tSHPM4";
const MAX_PAGES = 30, MAX_CREATE_LOOKUPS = 40;
const rpcUrl = () => (process.env.HELIUS_API_KEY ? `https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}` : "");

async function rpc(body: any, timeoutMs = 15000): Promise<any> {
  const url = rpcUrl(); if (!url) throw new Error("no RPC key");
  for (let t = 0; t < 4; t++) {
    const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: ac.signal });
      if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 600 * (t + 1))); continue; }
      return await r.json();
    } catch { await new Promise((s) => setTimeout(s, 400 * (t + 1))); } finally { clearTimeout(timer); }
  }
  throw new Error("RPC failed");
}

type Ev = { e: string; wallet: string; market?: bigint; strike?: number; size?: number; price?: number; gross?: number; fee?: number; side?: number; amount?: number; refund?: number; feeRefund?: number; ts: number };
const D = { fill: disc("event:FillEvent"), payout: disc("event:PayoutEvent"), refund: disc("event:VoidRefundEvent"), resolved: disc("event:MarketResolvedEvent"), voided: disc("event:MarketVoidedEvent") };
function decode(b64: string): Ev | null {
  const b = Buffer.from(b64, "base64"); if (b.length < 16) return null;
  const d = b.subarray(0, 8).toString("hex");
  const pk = (o: number) => b58.encode(b.subarray(o, o + 32));
  const u64 = (o: number) => b.readBigUInt64LE(o), num = (o: number) => Number(b.readBigUInt64LE(o)), i64 = (o: number) => Number(b.readBigInt64LE(o));
  try {
    if (d === D.fill) return { e: "fill", wallet: pk(8), market: u64(40), strike: b[48], size: num(49), price: num(57), gross: num(65), fee: num(73), side: b[81], ts: i64(82) };
    if (d === D.payout) return { e: "payout", wallet: pk(8), market: u64(40), amount: num(48), ts: i64(56) };
    if (d === D.resolved) return { e: "resolved", wallet: "", market: u64(8), strike: b[16], ts: 0 };
    if (d === D.voided) return { e: "voided", wallet: "", market: u64(8), ts: i64(16) };
    if (d === D.refund) return { e: "refund", wallet: pk(8), market: u64(40), refund: num(48), feeRefund: num(56), ts: i64(64) };
  } catch {}
  return null;
}

type Mk = { id: number; fx: string; slot: string; opens: number; opened: number; freeze: number; vol: number; win: number; labels: string[]; st: number };
const IX: any = IDX;
let ixCache: { list: Mk[]; fixtures: Record<string, [string, string, string, number]>; maxId: number } | null = null;
function baseIndex() {
  if (ixCache) return ixCache;
  const list: Mk[] = IX.markets.map((m: any[]) => ({ id: m[0], fx: m[1], slot: m[2], opens: m[3], opened: m[4], freeze: m[5], vol: m[6], win: m[7], labels: IX.labels[m[8]] ?? [], st: m[9] }));
  ixCache = { list, fixtures: { ...IX.fixtures }, maxId: IX.maxId };
  return ixCache;
}
async function fetchMarket(id: number): Promise<{ m: Mk; f: [string, string, string, number] | null } | null | "missing"> {
  try {
    const r = await fetch(`https://apiv2.closer.market/api/v1/fast-markets/${id}`, { headers: { "user-agent": "divvy-wrapped/1.0" }, signal: AbortSignal.timeout(6000) });
    if (r.status === 404) return "missing";
    const d = (await r.json())?.data; if (!d) return null;
    const w = d.marketWindow ?? {}, mk = d.market ?? {}, f = d.fixture ?? {};
    const s = (x: any) => (x ? Math.round(Number(x) / 1000) : 0);
    const win = d.livePoints?.isComplete ? (mk.outcomes ?? []).findIndex((o: any) => o.outcomeKey === d.livePoints.currentOutcomeKey) : -1;
    return { m: { id, fx: String(f.fixtureId ?? ""), slot: d.titles?.slotTitle ?? "", opens: s(w.opensAtMs), opened: s(w.openedAtMs), freeze: s(w.frozenAtMs || w.freezesAtMs), vol: Number(mk.volume?.marketVolumeAtomic ?? 0) > 0 ? 1 : 0, win, labels: (mk.outcomes ?? []).map((o: any) => o.label), st: w.state === "resolved" ? 1 : w.state === "voided" ? 2 : 0 },
      f: f.fixtureId ? [f.sport ?? "", f.competition?.name ?? "", d.titles?.matchTitle ?? "", s(f.scheduledStartAtMs)] : null };
  } catch { return null; }
}
async function freshIndex(needAfter: number, deadline: number) {
  const ix = baseIndex();
  const st = await store();
  const delta: { at: number; markets: Mk[]; fixtures: Record<string, any>; maxId: number } | null = await st.get("closer/index-delta").catch(() => null);
  const byId = new Map(ix.list.map((m) => [m.id, m])); const fixtures = { ...ix.fixtures };
  let maxId = ix.maxId;
  if (delta) { for (const m of delta.markets) byId.set(m.id, m); Object.assign(fixtures, delta.fixtures); maxId = Math.max(maxId, delta.maxId); }
  const coveredUntil = Math.max(0, ...[...byId.values()].filter((m) => m.opened).map((m) => m.freeze || m.opened));
  const staleOk = delta && Date.now() - delta.at < 20 * 60_000;
  if (needAfter > coveredUntil - 600 && !staleOk && Date.now() < deadline - 4000) {
    const now = Date.now() / 1000;
    const stale = [...byId.values()].filter((m) => !m.st && m.opens && m.opens < now && m.opens > needAfter - 86400 * 3).map((m) => m.id);
    const fresh: Mk[] = []; const fx: Record<string, any> = {};
    const run = async (ids: number[]) => { for (let i = 0; i < ids.length && Date.now() < deadline - 3500; i += 12) { const got = await Promise.all(ids.slice(i, i + 12).map(fetchMarket)); got.forEach((g) => { if (g && g !== "missing") { fresh.push(g.m); if (g.f) fx[g.m.fx] = g.f; } }); } };
    await run(stale.slice(0, 300));
    let misses = 0, id = maxId + 1;
    while (misses < 15 && Date.now() < deadline - 3500 && id < maxId + 1200) {
      const ids = Array.from({ length: 12 }, (_, k) => id + k); id += 12;
      const got = await Promise.all(ids.map(fetchMarket));
      got.forEach((g, k) => { if (g === "missing") misses++; else if (g) { misses = 0; fresh.push(g.m); if (g.f) fx[g.m.fx] = g.f; maxId = Math.max(maxId, ids[k]); } });
    }
    for (const m of fresh) byId.set(m.id, m); Object.assign(fixtures, fx);
    const keep = [...byId.values()].filter((m) => m.id > ix.maxId || fresh.some((f) => f.id === m.id) || delta?.markets.some((d) => d.id === m.id));
    await st.set("closer/index-delta", { at: Date.now(), markets: keep, fixtures: Object.fromEntries(Object.entries(fixtures).filter(([k]) => !(k in ix.fixtures))), maxId }).catch(() => {});
  }
  return { list: [...byId.values()], fixtures };
}

export async function closer(wallet: string, deadline: number, ctx: SyncCtx | null = null): Promise<ReaderOut> {
  const base = { id: "closer" as const, name: "Closer", chain: "Solana" as const, kind: "Live sports markets" as const, wallet, betsLabel: "trades", pnlSource: "ours" as const,
    pnlHow: "", favLabel: "Top competitions" };
  if (!rpcUrl()) return empty(base, "error", "Closer reading is switched off on this server (no Solana RPC key).");
  const t0 = Date.now();
  const user = findPda([new TextEncoder().encode("user"), b58.decode(wallet)], PROGRAM);
  const key = (e: Ev) => `${e.e}:${e.market}:${e.ts}:${e.gross ?? e.amount ?? e.refund}:${e.strike ?? ""}:${e.side ?? ""}`;
  const cur = ctx?.cursor ?? null;
  const prior: Ev[] = (ctx?.rows ?? []).filter((r) => r.data?.e).map((r) => ({ ...r.data, market: r.data.market != null ? BigInt(r.data.market) : undefined }));
  const seen = new Set(prior.map(key));
  const fresh: Ev[] = []; let read = cur?.read ?? 0, pages = 0, oldest: number = cur?.oldest ?? Infinity, newest: number = cur?.lastTs ?? 0;
  const scan = async (blockTime: Record<string, number>): Promise<"done" | "capped"> => {
    let token: string | undefined;
    for (;;) {
      if (pages >= MAX_PAGES || Date.now() > deadline - 5000) return "capped";
      const j = await rpc({ jsonrpc: "2.0", id: 1, method: "getTransactionsForAddress", params: [user, { transactionDetails: "full", limit: 100, sortOrder: "desc", encoding: "json", maxSupportedTransactionVersion: 1, filters: { blockTime, status: "succeeded" }, ...(token ? { paginationToken: token } : {}) }] }, 20000);
      if (j?.error) { if (pages === 0) throw new Error("rpc error"); return "capped"; }
      pages++;
      const data: any[] = j?.result?.data ?? [];
      for (const t of data) {
        if (t?.meta?.err) continue; read++;
        if (t.blockTime) { oldest = Math.min(oldest, t.blockTime); newest = Math.max(newest, t.blockTime); }
        for (const l of (t?.meta?.logMessages ?? []) as string[]) if (l.startsWith("Program data: ")) { const e = decode(l.slice(14)); if (e && e.wallet === wallet && !seen.has(key(e))) { seen.add(key(e)); fresh.push(e); } }
      }
      token = j?.result?.paginationToken;
      if (!data.length || !token) return "done";
    }
  };
  let complete = !!cur?.complete, gap = false;
  try {
    if (cur) gap = "capped" === await scan({ gte: Number(cur.lastTs ?? cur.scannedAt ?? Y0), lt: Y1 });
    if (!complete) complete = (await scan({ gte: Y0, lt: Math.min(Y1, Number.isFinite(oldest) && cur ? oldest + 1 : Y1) })) === "done";
  } catch { if (!prior.length) return empty(base, "error", "Couldn't reach the Solana node."); }
  const capped = !complete || gap;
  const _cursor = { lastTs: gap ? cur?.lastTs ?? null : newest || null, oldest: Number.isFinite(oldest) ? oldest : null, complete, read, scannedAt: Math.floor(t0 / 1000) - 60 };
  const _rows: Row[] = fresh.map((e) => {
    const inUsd = e.e === "fill" && e.side === 0 ? (e.gross! + e.fee!) / 1e6 : 0;
    const outUsd = e.e === "fill" && e.side !== 0 ? (e.gross! - e.fee!) / 1e6 : e.e === "payout" ? e.amount! / 1e6 : e.e === "refund" ? (e.refund! + e.feeRefund!) / 1e6 : 0;
    return { raw_id: `closer:${wallet}:${key(e)}`, time: e.ts, inUsd: r2(inUsd), outUsd: r2(outUsd), outcome: e.e === "payout" ? "win" : e.e === "refund" ? "push" : "trade", label: `Market #${String(e.market ?? "")}`, data: { ...e, market: e.market != null ? String(e.market) : null } };
  });
  const evs = [...prior, ...fresh];
  if (!read && !evs.length) return { ...empty(base, "empty"), _rows, _cursor };
  const fills = evs.filter((e) => e.e === "fill" && in2026(e.ts));
  if (!fills.length) return { ...empty(base, "empty"), _rows, _cursor };
  const uniq = [...new Map(evs.map((e) => [key(e), e])).values()];
  const F = uniq.filter((e) => e.e === "fill" && in2026(e.ts)), P = uniq.filter((e) => e.e === "payout"), R = uniq.filter((e) => e.e === "refund");
  type Agg = { id: bigint; fills: Ev[]; spent: number; back: number; vol: number; fees: number; strikes: Set<number>; t0: number; t1: number; paid: number };
  const M = new Map<string, Agg>();
  const g = (id: bigint) => { const k = String(id); let a = M.get(k); if (!a) { a = { id, fills: [], spent: 0, back: 0, vol: 0, fees: 0, strikes: new Set(), t0: Infinity, t1: 0, paid: 0 }; M.set(k, a); } return a; };
  for (const f of F) { const a = g(f.market!); a.fills.push(f); a.vol += f.gross!; a.fees += f.fee!; a.t0 = Math.min(a.t0, f.ts); a.t1 = Math.max(a.t1, f.ts); if (f.side === 0) { a.spent += f.gross! + f.fee!; a.strikes.add(f.strike!); } else a.back += f.gross! - f.fee!; }
  for (const p of P) { const a = M.get(String(p.market)); if (a) { a.back += p.amount!; a.paid += p.amount!; } }
  for (const r of R) { const a = M.get(String(r.market)); if (a) a.back += r.refund! + r.feeRefund!; }
  const latest = Math.max(...[...M.values()].map((a) => a.t1));
  const { list, fixtures } = await freshIndex(latest, deadline).catch(() => ({ list: baseIndex().list, fixtures: baseIndex().fixtures }));
  const match = new Map<string, Mk | null>(); const pending: [Agg, Mk[]][] = [];
  for (const a of M.values()) {
    let c = list.filter((m) => m.vol && m.opened && m.opened - 10 <= a.t0 && a.t1 <= (m.freeze || m.opened + 900) + 10);
    if (c.length === 1) match.set(String(a.id), c[0]); else if (c.length > 1) pending.push([a, c]); else match.set(String(a.id), null);
  }
  pending.sort((x, y) => y[0].vol - x[0].vol);
  for (let i = 0; i < pending.length; i += 8) {
    const chunk = pending.slice(i, i + 8);
    if (i >= MAX_CREATE_LOOKUPS || Date.now() > deadline - 3000) { chunk.forEach(([a]) => match.set(String(a.id), null)); continue; }
    await Promise.all(chunk.map(async ([a, c0]) => {
      let c = c0;
      const out = await outcomeOf(a.id, a.t1, deadline).catch(() => null);
      if (out?.voided) c = c.filter((m) => m.st === 2);
      else if (out && out.win != null) c = c.filter((m) => m.win === out.win);
      if (c.length > 1) {
        const created = await createdAt(a.id, deadline).catch(() => null);
        if (created) c = c.filter((m) => created >= m.opened - 300 && created <= m.opened + 60);
      }
      match.set(String(a.id), c.length === 1 ? c[0] : null);
    }));
  }
  for (const [a] of pending) if (!match.has(String(a.id))) match.set(String(a.id), null);
  const months = Array(12).fill(0); for (const f of F) months[monthOf(f.ts)]++;
  const comps = new Map<string, { count: number; volumeUsd: number }>(), sports = new Map<string, { count: number; volumeUsd: number }>(), games = new Map<string, { count: number; volumeUsd: number }>();
  let spent = 0, back = 0, vol = 0, fees = 0, wins = 0, losses = 0, mapped = 0;
  let best: { a: Agg; m: Mk | null; net: number } | null = null, worst: { a: Agg; m: Mk | null; net: number } | null = null;
  for (const a of M.values()) {
    spent += a.spent; back += a.back; vol += a.vol; fees += a.fees;
    const net = a.back - a.spent; if (net > 0) wins++; else if (net < 0) losses++;
    const m = match.get(String(a.id)) ?? null; const fx = m ? fixtures[m.fx] : null;
    if (m) mapped++;
    if (fx) { bump(comps, fx[1] || fx[0], a.vol / 1e6); bump(sports, fx[0], a.vol / 1e6); bump(games, fx[2], a.vol / 1e6); }
    if (!best || net > best.net) best = { a, m, net };
    if (!worst || net < worst.net) worst = { a, m, net };
  }
  const label = (id: bigint) => `Market #${String(id).slice(-6)}`;
  const bfx = best?.m ? fixtures[best.m.fx] : null;
  return {
    ...base, status: "ok", bets: F.length, volumeUsd: r2(vol / 1e6), pnlUsd: r2((back - spent) / 1e6), wins, losses, months,
    bestWin: best && best.net > 0 ? { title: bfx ? bfx[2] : label(best.a.id), sub: bfx ? `${best.m!.slot}${bfx[1] ? ` · ${bfx[1]}` : ""}` : "Match name not linked", profitUsd: r2(best.net / 1e6), at: best.a.t1 } : null,
    worst: worst && worst.net < 0 ? (() => { const wf = worst.m ? fixtures[worst.m.fx] : null; return { title: wf ? wf[2] : label(worst.a.id), sub: wf ? `${worst.m!.slot}${wf[1] ? ` · ${wf[1]}` : ""}` : "Match name not linked", profitUsd: r2(worst.net / 1e6), at: worst.a.t1 }; })() : null,
    category: "sports", favs: topN(comps, 5), markets: topN(games, 3),
    closer: { markets: M.size, mapped, payouts: P.length, feesUsd: r2(fees / 1e6), sports: topN(sports, 3) },
    partial: capped ? { fetched: read, total: null, why: `Very active wallet: we read ${read.toLocaleString("en-US")} of your most recent Closer transactions; open the wrap again to read further back.` } : null,
    note: mapped < M.size ? `${mapped} of ${M.size} markets linked to a match; the rest show as “Market #id”.` : undefined,
    ms: Date.now() - t0, _rows, _cursor,
  };
}

async function outcomeOf(id: bigint, after: number, deadline: number): Promise<{ win: number | null; voided: boolean } | null> {
  if (Date.now() > deadline - 2500) return null;
  const pda = findPda([new TextEncoder().encode("market"), u64le(id)], PROGRAM);
  let token: string | undefined;
  for (let k = 0; k < 3; k++) {
    const j = await rpc({ jsonrpc: "2.0", id: 1, method: "getTransactionsForAddress", params: [pda, { transactionDetails: "full", limit: 50, sortOrder: "asc", encoding: "json", maxSupportedTransactionVersion: 1, filters: { blockTime: { gte: after } }, ...(token ? { paginationToken: token } : {}) }] }, 10000);
    for (const t of j?.result?.data ?? []) for (const l of (t?.meta?.logMessages ?? []) as string[]) {
      if (!l.startsWith("Program data: ")) continue; const e = decode(l.slice(14));
      if (e && e.market === id && e.e === "resolved") return { win: e.strike!, voided: false };
      if (e && e.market === id && e.e === "voided") return { win: null, voided: true };
    }
    token = j?.result?.paginationToken; if (!token || !(j?.result?.data ?? []).length) break;
  }
  return null;
}
async function createdAt(id: bigint, deadline: number): Promise<number | null> {
  if (Date.now() > deadline - 2500) return null;
  const pda = findPda([new TextEncoder().encode("market"), u64le(id)], PROGRAM);
  const j = await rpc({ jsonrpc: "2.0", id: 1, method: "getTransactionsForAddress", params: [pda, { transactionDetails: "signatures", limit: 1, sortOrder: "asc" }] }, 8000);
  const first = j?.result?.data?.[0];
  return first?.blockTime ?? null;
}
