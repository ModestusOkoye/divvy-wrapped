import type { ReaderOut } from "./sync";
import { r2, bump, topN, empty, getJson, ev, summarise, rowsOf, Y0 } from "./types";
const API = "https://api-v2.myriadprotocol.com";
const MONEY = new Set(["0x55d398326f99059ff775485246999027b3197955", "0x8d0d000ee44948fc98c9b98a4fa4921476f08b0d", "0x84a71ccd554cc1b02749b35d22f684cc8ec987e1", "0x176211869ca2b568f2a7d4ee941e073a821ee1ff"]);
const MAX_PAGES = 10;

export async function myriad(addr: string, deadline: number): Promise<ReaderOut> {
  const base = { id: "myriad" as const, name: "Myriad", chain: "BNB Chain / Abstract", kind: "Prediction market", wallet: addr.toLowerCase(), betsLabel: "trades", pnlSource: "ours" as const,
    pnlHow: "", favLabel: "Markets" };
  const t0 = Date.now();
  const rows: any[] = []; let page = 1, capped = false, pts = 0;
  while (page <= MAX_PAGES) {
    if (Date.now() > deadline - 2500) { capped = true; break; }
    let j: any;
    try { j = await getJson(`${API}/users/${addr}/events?trading_model=all&since=${Y0}&limit=100&page=${page}`, { timeoutMs: 8000 }, 2); }
    catch { if (page === 1) return empty(base, "error", "Myriad didn't answer."); capped = true; break; }
    rows.push(...(j?.data ?? []));
    if (!j?.pagination?.hasNext) break;
    page++; if (page > MAX_PAGES) capped = true;
  }
  const N: any[] = []; const cats = new Map<string, { count: number; volumeUsd: number }>();
  for (const r of rows) {
    const t = Number(r.timestamp ?? 0); if (t < Y0) continue;
    if (!MONEY.has(String(r.token ?? "").toLowerCase())) { pts++; continue; }
    const usd = Number(r.value ?? 0) || 0; const a = String(r.action ?? ""); const title = r.marketTitle ?? "Market"; const key = String(r.marketId ?? title);
    if (a === "buy") { N.push({ ...ev("myriad", t, usd, 0, "trade", title, r.outcomeTitle), key }); bump(cats, title, usd); }
    else if (a === "sell") N.push({ ...ev("myriad", t, 0, usd, "trade", title), key, settled: true });
    else if (/claim/.test(a)) N.push({ ...ev("myriad", t, 0, usd, a === "claim_winnings" ? "win" : "push", title), key, settled: true });
  }
  if (!N.length) return empty(base, "empty", pts ? "Only PTS points markets this year (not real money)." : undefined);
  const s = summarise(N);
  const _rows = rowsOf("myriad", addr.toLowerCase(), N);
  return {
    ...base, category: "prediction", status: "ok", bets: N.length, volumeUsd: r2(s.volumeUsd + N.filter((x) => x.outcome === "trade").reduce((a, x) => a + x.outUsd, 0)), pnlUsd: s.pnlUsd, wins: s.wins, losses: s.losses, months: s.months,
    bestWin: s.bestWin, worst: s.worst, favs: topN(cats, 4), extra: { markets: s.groups },
    note: pts ? `${pts} points-only (PTS) rows skipped.` : undefined,
    partial: capped ? { fetched: rows.length, total: null, why: `We read your latest ${rows.length} Myriad rows.` } : null,
    ms: Date.now() - t0, _rows,
  };
}
