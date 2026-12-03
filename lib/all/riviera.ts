import { r2, bump, topN, empty, ev, summarise, Y0, Y1 } from "./types";
import type { ReaderOut, SyncCtx, Row } from "./sync";
const G = "https://api.goldsky.com/api/public/project_cmhc9xxbogxxl01umd2ow9w5r/subgraphs/riviera-base/prod/gn";
const GAME: Record<string, string> = { DOUGHNUT_SLOT: "Doughnut slots", PLINKO: "Plinko", SCRATCH: "Scratch cards", COINFLIP: "Coin flip", SLOTS: "Slots", CUPS: "Cups", DICE: "Dice", CRASH: "Crash", ROULETTE: "Roulette", KENO: "Keno", WHEEL: "Wheel" };
const nice = (g: string) => GAME[g] ?? g.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

async function gql(query: string, timeoutMs = 9000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), timeoutMs);
  try { const r = await fetch(G, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ query }), signal: ac.signal }); const j = await r.json(); if (j.errors) throw new Error("subgraph error"); return j.data; }
  finally { clearTimeout(t); }
}

export async function riviera(addr: string, deadline: number, ctx: SyncCtx | null = null): Promise<ReaderOut> {
  const base = { id: "riviera" as const, name: "Riviera", chain: "Base", kind: "Casino", wallet: addr.toLowerCase(), betsLabel: "spins & rolls", pnlSource: "platform" as const,
    pnlHow: "", favLabel: "Games" };
  const t0 = Date.now(); const a = addr.toLowerCase();
  const prior = (ctx?.rows ?? []).map((r) => ({ id: r.raw_id.slice(8), gameType: r.data?.g ?? "", amountUSD: r.data?.a ?? r.inUsd, profitUSD: r.data?.p ?? r.outUsd - r.inUsd, won: r.outcome === "win", blockTimestamp: r.time, old: true }));
  const bets: any[] = [...prior]; let after = ctx?.cursor?.lastTs ? Number(ctx.cursor.lastTs) - 1 : Y0 - 1, capped = false;
  try {
    for (let page = 0; page < 10; page++) {
      if (Date.now() > deadline - 2000) { capped = true; break; }
      const d = await gql(`{ bets(first: 1000, orderBy: blockTimestamp, orderDirection: asc, where: { player: "${a}", blockTimestamp_gt: ${after}, blockTimestamp_lt: ${Y1} }) { id gameType amountUSD profitUSD won blockTimestamp } }`);
      const b: any[] = d?.bets ?? []; bets.push(...b);
      if (b.length < 1000) break;
      after = Number(b.at(-1).blockTimestamp) - 1;
      if (page === 9) capped = true;
    }
  } catch { if (!bets.length) return empty(base, "error", "Riviera's data feed didn't answer."); capped = true; }
  const _rows: Row[] = bets.filter((b) => !b.old).map((b) => ({ raw_id: `riviera:${b.id}`, time: Number(b.blockTimestamp), inUsd: r2(Number(b.amountUSD) || 0), outUsd: r2(Math.max(0, (Number(b.amountUSD) || 0) + (Number(b.profitUSD) || 0))), outcome: b.won ? "win" : "loss", label: nice(b.gameType), data: { g: b.gameType, p: Number(b.profitUSD) || 0, a: Number(b.amountUSD) || 0 } }));
  const _cursor = { lastTs: Math.max(0, ...bets.map((b) => Number(b.blockTimestamp))) || null };
  const uniq = [...new Map(bets.map((b) => [b.id, b])).values()];
  if (!uniq.length) return { ...empty(base, "empty"), _rows, _cursor };
  const games = new Map<string, { count: number; volumeUsd: number }>(); const N: any[] = []; let wins = 0;
  for (const b of uniq) {
    const stake = Number(b.amountUSD) || 0, profit = Number(b.profitUSD) || 0, t = Number(b.blockTimestamp);
    bump(games, nice(b.gameType), stake); if (b.won) wins++;
    N.push({ ...ev("riviera", t, stake, Math.max(0, stake + profit), b.won ? "win" : "loss", nice(b.gameType)), key: b.id, settled: true });
  }
  const s = summarise(N);
  return {
    ...base, category: "casino", status: "ok", bets: uniq.length, volumeUsd: s.volumeUsd, pnlUsd: s.pnlUsd, wins, losses: uniq.length - wins, months: s.months,
    bestWin: s.bestWin, worst: s.worst, favs: topN(games, 4, "count"), extra: { topGame: topN(games, 1, "count")[0]?.name ?? null },
    partial: capped ? { fetched: uniq.length, total: null, why: `We read your first ${uniq.length.toLocaleString("en-US")} Riviera bets of 2026; open the wrap again for the rest.` } : null,
    ms: Date.now() - t0, _rows, _cursor,
  };
}
