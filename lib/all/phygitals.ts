import { r2, empty, ev, summarise, Y0, Y1 } from "./types";
import type { ReaderOut, SyncCtx, Row } from "./sync";
const GACHA_ATA = "B73ttuVCWzLmTHr5D2MGxMGYVzL4zj8MmSPLvqE8d9qV";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const MAX_PAGES = 15;
const rpcUrl = () => (process.env.HELIUS_API_KEY ? `https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}` : "");
async function rpc(body: any, timeoutMs = 12000): Promise<any> {
  const url = rpcUrl(); if (!url) throw new Error("no RPC key");
  for (let t = 0; t < 3; t++) {
    const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: ac.signal });
      if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 600 * (t + 1))); continue; }
      return await r.json();
    } catch { await new Promise((s) => setTimeout(s, 400 * (t + 1))); } finally { clearTimeout(timer); }
  }
  throw new Error("RPC failed");
}

export async function phygitals(wallet: string, deadline: number, ctx: SyncCtx | null = null): Promise<ReaderOut> {
  const base = { id: "phygitals" as const, name: "Phygitals", chain: "Solana", kind: "Gacha packs", wallet, betsLabel: "pack pulls", pnlSource: "ours" as const,
    pnlHow: "", favLabel: "Packs" };
  const t0 = Date.now();
  const cur = ctx?.cursor ?? null;
  const seen = new Set((ctx?.rows ?? []).map((r) => r.raw_id));
  const fresh: Row[] = [];
  let pages = 0, oldest: number = cur?.oldest ?? Infinity, newest: number = cur?.lastTs ?? 0;
  const scan = async (blockTime: Record<string, number>): Promise<"done" | "capped"> => {
    let token: string | undefined;
    for (;;) {
      if (pages >= MAX_PAGES || Date.now() > deadline - 3000) return "capped";
      const j = await rpc({ jsonrpc: "2.0", id: 1, method: "getTransactionsForAddress", params: [wallet, { transactionDetails: "full", limit: 100, sortOrder: "desc", encoding: "json", maxSupportedTransactionVersion: 1,
        filters: { blockTime, status: "succeeded", tokenAccounts: "balanceChanged" }, ...(token ? { paginationToken: token } : {}) }] });
      if (j?.error) { if (!pages) throw new Error("rpc"); return "capped"; }
      const data: any[] = j?.result?.data ?? []; pages++;
      for (const t of data) {
        if (t.blockTime) { oldest = Math.min(oldest, t.blockTime); newest = Math.max(newest, t.blockTime); }
        const la = t?.meta?.loadedAddresses ?? {};
        const keys: string[] = [...(t?.transaction?.message?.accountKeys ?? []), ...(la.writable ?? []), ...(la.readonly ?? [])];
        const gi = keys.indexOf(GACHA_ATA); if (gi < 0) continue;
        const sig = t?.transaction?.signatures?.[0] ?? `${t.blockTime}:${gi}`; const id = `phygitals:${sig}`;
        if (seen.has(id)) continue;
        const amt = (arr: any[] = []) => { const b = arr.find((x) => x.accountIndex === gi && x.mint === USDC); return b ? Number(b.uiTokenAmount?.uiAmount ?? 0) : 0; };
        const d = amt(t.meta.postTokenBalances) - amt(t.meta.preTokenBalances);
        const mine = (arr: any[] = []) => arr.filter((x) => x.owner === wallet && x.mint === USDC).reduce((a, x) => a + Number(x.uiTokenAmount?.uiAmount ?? 0), 0);
        const du = mine(t.meta.postTokenBalances) - mine(t.meta.preTokenBalances);
        if (d > 0.001 && du < -0.001) { seen.add(id); fresh.push({ raw_id: id, time: t.blockTime, inUsd: r2(Math.min(d, -du)), outUsd: 0, outcome: "pull", label: "Phygitals pack" }); }
        else if (d < -0.001 && du > 0.001) { seen.add(id); fresh.push({ raw_id: id, time: t.blockTime, inUsd: 0, outUsd: r2(Math.min(-d, du)), outcome: "trade", label: "Instant sell-back" }); }
      }
      token = j?.result?.paginationToken;
      if (!data.length || !token) return "done";
    }
  };
  let complete = !!cur?.complete, gap = false;
  try {
    if (cur) gap = "capped" === await scan({ gte: Number(cur.lastTs ?? cur.scannedAt ?? Y0), lt: Y1 });
    if (!complete) complete = (await scan({ gte: Y0, lt: Math.min(Y1, Number.isFinite(oldest) && cur ? oldest + 1 : Y1) })) === "done";
  } catch { if (!ctx?.rows.length) return empty(base, "error", "Couldn't reach the Solana node."); }
  const _cursor = { lastTs: gap ? cur?.lastTs ?? null : newest || null, oldest: Number.isFinite(oldest) ? oldest : null, complete, scannedAt: Math.floor(t0 / 1000) - 60 };
  const all = [...(ctx?.rows ?? []), ...fresh];
  const N = all.map((x) => ({ ...ev("phygitals", x.time, x.inUsd, x.outUsd, x.outcome as any, x.label), key: x.raw_id, settled: true }));
  const pulls = N.filter((x) => x.outcome === "pull").length, sold = N.filter((x) => x.outcome === "trade").length;
  if (!pulls) return { ...empty(base, "empty"), _rows: fresh, _cursor };
  const s = summarise(N);
  const packs = new Map<number, number>(); N.filter((x) => x.outcome === "pull").forEach((x) => packs.set(Math.round(x.inUsd), (packs.get(Math.round(x.inUsd)) ?? 0) + 1));
  const fav = [...packs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([p, n]) => ({ name: `$${p} packs`, count: n, volumeUsd: r2(p * n) }));
  const spent = r2(N.filter((x) => x.outcome === "pull").reduce((a, x) => a + x.inUsd, 0));
  return {
    ...base, category: "gacha", status: "ok", bets: pulls, volumeUsd: spent, pnlUsd: s.pnlUsd, months: Array.from({ length: 12 }, (_, m) => N.filter((x) => x.outcome === "pull" && x.time >= Y0 && x.time < Y1 && new Date(x.time * 1000).getUTCMonth() === m).length),
    bestWin: null, worst: null, favs: fav, wins: 0, losses: 0,
    gacha: { pulls, spentUsd: spent, buybackUsd: s.outUsd, kept: Math.max(0, pulls - sold), keptValueUsd: 0, soldBack: sold, bestPull: null, categories: fav },
    extra: { pulls, sold, spentUsd: spent, backUsd: s.outUsd },
    partial: complete && !gap ? null : { fetched: pulls, total: null, why: "Very active wallet: we read your latest transactions; open the wrap again to read further back." },
    ms: Date.now() - t0, _rows: fresh, _cursor,
  };
}
