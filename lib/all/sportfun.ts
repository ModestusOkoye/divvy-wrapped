import { r2, empty, ev, summarise, Y0, Y1 } from "./types";
import type { ReaderOut, SyncCtx, Row as DbRow } from "./sync";
import { store } from "../store";

const RPC = "https://base-rpc.publicnode.com";
const C = ["0x9da1bB4e725ACc0d96010b7cE2A7244Cda446617", "0x4Fdce033b9F30019337dDC5cC028DC023580585e"];
const BUY = "0x687289c2856f43779157318472d0a835253d93a290e03ee79b9e27b0e403493d", SELL = "0x2ac32fc1571b5f084cc08aa7b74d280dd7ccf29a3c58d1b42c369291f06a9a46", SWAP = "0x627892cdf8066c17932571d7916884f22f3b911facbe7b6f37e8877c58242105";
const SPAN = 50_000, PAR = 12;
type Row = [number, 0 | 1 | 2, number, number, string];
type State = { lo: number; hi: number; floor: boolean; rows: Row[]; tx: string[] };

async function call(method: string, params: any[], timeoutMs = 9000): Promise<any> {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: ac.signal });
    if (r.status === 403) { const e: any = new Error("403"); e.code = 403; throw e; }
    const j = await r.json(); if (j.error) { const e: any = new Error(j.error.message); e.code = j.error.code; throw e; } return j.result;
  } finally { clearTimeout(t); }
}
function arrays(data: string, n: number): bigint[][] {
  const b = data.slice(2); const w = (i: number) => BigInt("0x" + b.slice(i * 64, i * 64 + 64));
  const out: bigint[][] = [];
  for (let k = 0; k < n; k++) { const off = Number(w(k)) / 32; const len = Number(w(off)); out.push(Array.from({ length: len }, (_, i) => w(off + 1 + i))); }
  return out;
}
const sum = (a: bigint[]) => Number(a.reduce((x, y) => x + y, 0n)) / 1e6;
function decode(l: any, user: string): Row | null {
  const t = Number(l.blockTimestamp ?? 0); const k = l.topics[0];
  try {
    if (k === BUY) { const a = arrays(l.data, 5); const direct = ("0x" + l.topics[1].slice(26)).toLowerCase() === user; return [t, 0, direct ? sum(a[2]) : 0, 0, a[0].join(",")]; }
    if (k === SELL) { const a = arrays(l.data, 5); return [t, 1, 0, sum(a[2]), a[0].join(",")]; }
    if (k === SWAP) { const a = arrays(l.data, 6); return [t, 2, 0, 0, [...a[0], ...a[2]].join(",")]; }
  } catch {}
  return null;
}
async function logs(from: number, to: number, topic: string, end: number) {
  for (let t = 0; t < 3 && Date.now() < end - 800; t++) {
    try { return await call("eth_getLogs", [{ address: C, fromBlock: "0x" + from.toString(16), toBlock: "0x" + to.toString(16), topics: [[BUY, SELL, SWAP], null, topic] }], Math.min(9000, end - Date.now())); }
    catch (e: any) { if (e?.code === 403) throw e; await new Promise((s) => setTimeout(s, 400 * (t + 1))); }
  }
  throw new Error("getLogs failed");
}

export async function sportfun(addr: string, deadline: number, ctx: SyncCtx | null = null): Promise<ReaderOut> {
  const user = addr.toLowerCase();
  const base = { id: "sportfun" as const, name: "Sport.fun", chain: "Base", kind: "Fantasy football", wallet: user, betsLabel: "player trades", pnlSource: "ours" as const,
    pnlHow: "", favLabel: "Players" };
  const t0 = Date.now(); const topic = "0x" + "0".repeat(24) + user.slice(2);
  const sk = `sf/v1/${user}`;
  let head: number, headTs: number, code: string;
  try {
    const [b, c] = await Promise.all([call("eth_getBlockByNumber", ["latest", false], 6000), call("eth_getCode", [user, "latest"], 6000)]);
    head = parseInt(b.number, 16) - 30; headTs = parseInt(b.timestamp, 16); code = String(c ?? "0x");
  } catch { return empty(base, "error", "Base node didn't answer."); }
  if (code === "0x") return empty(base, "empty");
  const start = Math.max(0, head - Math.ceil((headTs - Y0) / 2));
  const legacy: State | null = !ctx || !ctx.cursor ? await (await store()).get(sk).catch(() => null) : null;
  const prev: State | null = ctx?.cursor ? { lo: ctx.cursor.lo, hi: ctx.cursor.hi, floor: !!ctx.cursor.floor, rows: ctx.rows.map((r) => r.data as Row), tx: ctx.rows.map((r) => r.raw_id.split(":").slice(2).join(":")) } : legacy;
  const fresh: DbRow[] = [];
  if (ctx && legacy?.rows?.length) {
    const n = new Map<string, number>();
    for (const r of legacy.rows) { const b = `sportfun:${user}:legacy:${r.join("|")}`; const k = (n.get(b) ?? 0) + 1; n.set(b, k); fresh.push({ raw_id: `${b}:${k}`.slice(0, 400), time: r[0], inUsd: r2(r[2]), outUsd: r2(r[3]), outcome: "trade", label: r[1] === 0 ? "Bought player shares" : r[1] === 1 ? "Sold player shares" : "Swapped players", data: r }); }
  }
  const st: State = prev && prev.rows ? prev : { lo: head + 1, hi: head, floor: false, rows: [], tx: [] };
  const was = { hi: st.hi, lo: st.lo, floor: st.floor };
  const seen = new Set(st.tx ?? []);
  const end = st.rows.length ? deadline - 3000 : Math.min(deadline - 3000, t0 + 13000);
  const add = (L: any[]) => { for (const l of L) { const id = `${l.transactionHash}:${l.logIndex}`; if (seen.has(id)) continue; const r = decode(l, user); if (r) { seen.add(id); st.rows.push(r); fresh.push({ raw_id: `sportfun:${user}:${id}`, time: r[0], inUsd: r2(r[2]), outUsd: r2(r[3]), outcome: "trade", label: r[1] === 0 ? "Bought player shares" : r[1] === 1 ? "Sold player shares" : "Swapped players", data: r }); } } };
  const ranges: [number, number, boolean][] = [];
  for (let a = st.hi + 1; a <= head; a += SPAN) ranges.push([a, Math.min(a + SPAN - 1, head), true]);
  if (!st.floor) for (let b = st.lo - 1; b >= start; b -= SPAN) ranges.push([Math.max(start, b - SPAN + 1), b, false]);
  let failed = false;
  for (let i = 0; i < ranges.length; i += PAR) {
    if (Date.now() > end - 1500) break;
    const chunk = ranges.slice(i, i + PAR);
    const res = await Promise.allSettled(chunk.map(([a, b]) => logs(a, b, topic, end)));
    let stop = false, fwd = true, back = true;
    res.forEach((r, k) => {
      const [a, b, isFwd] = chunk[k];
      if (r.status === "fulfilled") {
        add(r.value);
        if (isFwd) { if (fwd && a === st.hi + 1) st.hi = b; else fwd = false; }
        else { if (back && b === st.lo - 1) st.lo = a; else back = false; }
      } else {
        if (isFwd) fwd = false; else back = false;
        if ((r.reason as any)?.code === 403 && !isFwd && headTs - (head - a) * 2 < headTs - 290 * 86400) st.floor = true; else failed = true;
        stop = true;
      }
    });
    if (stop) break;
  }
  if (st.lo <= start) st.floor = true;
  st.tx = [...seen].slice(-5000);
  if (!ctx && (!prev || st.hi > was.hi || st.lo < was.lo || st.floor !== was.floor)) await (await store()).set(sk, st).catch(() => {});
  const _rows = fresh, _cursor = { lo: st.lo, hi: st.hi, floor: st.floor };
  const y = st.rows.filter((r) => r[0] >= Y0 && r[0] < Y1);
  if (!y.length) {
    if (failed && !prev && st.lo > head && st.hi <= was.hi) return empty(base, "error", "Base node was slow; open the wrap again to finish reading Sport.fun.");
    const d0 = new Date((headTs - (head - st.lo) * 2) * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    return { ...empty(base, "empty", st.floor || st.lo <= start ? undefined : `No Sport.fun trades since ${d0}; older 2026 blocks are read next time.`), _rows, _cursor };
  }
  const players = new Set<string>(); const counts = new Map<string, number>();
  const N = y.map((r) => { r[4].split(",").filter(Boolean).forEach((p) => { players.add(p); counts.set(p, (counts.get(p) ?? 0) + 1); }); return { ...ev("sportfun", r[0], r[2], r[3], "trade", r[1] === 0 ? "Bought player shares" : r[1] === 1 ? "Sold player shares" : "Swapped players"), key: `${r[0]}:${r[1]}` }; });
  const s = summarise(N);
  const buys = y.filter((r) => r[1] === 0).length, sells = y.filter((r) => r[1] === 1).length, swaps = y.filter((r) => r[1] === 2).length;
  const fromTs = st.floor ? Math.max(Y0, headTs - (head - st.lo) * 2) : headTs - (head - st.lo) * 2;
  const fullYear = st.floor && st.lo <= start;
  const firstDay = new Date(Math.max(Y0, fromTs) * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return {
    ...base, category: "fantasy", status: "ok", bets: y.length, volumeUsd: r2(s.volumeUsd + s.outUsd), pnlUsd: null, months: s.months,
    bestWin: null, worst: null, favs: [], wins: 0, losses: 0,
    extra: { players: players.size, buys, sells, swaps, cashInUsd: s.volumeUsd, cashOutUsd: s.outUsd },
    partial: fullYear ? null : { fetched: y.length, total: null, why: `Sport.fun read from ${firstDay} 2026 onward${st.floor ? "" : "; open the wrap again to read further back"}.` },
    note: `Traded shares in ${players.size} player${players.size === 1 ? "" : "s"}: ${buys} buys, ${sells} sells, ${swaps} swaps.`,
    ms: Date.now() - t0, _rows, _cursor,
  };
}
