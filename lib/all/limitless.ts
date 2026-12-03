import type { ReaderOut } from "./sync";
import { r2, bump, topN, empty, getJson, ev, summarise, rowsOf, Y0 } from "./types";
const API = "https://api.limitless.exchange";
const MAX_PAGES = 25;

export async function limitless(addr: string, deadline: number): Promise<ReaderOut> {
  const base = { id: "limitless" as const, name: "Limitless", chain: "Base", kind: "Prediction market", wallet: addr.toLowerCase(), betsLabel: "trades", pnlSource: "ours" as const,
    pnlHow: "", favLabel: "Markets" };
  const t0 = Date.now();
  const rows: any[] = []; let cursor = "", pages = 0, capped = false;
  while (pages < MAX_PAGES) {
    if (Date.now() > deadline - 2500) { capped = true; break; }
    let j: any;
    try { j = await getJson(`${API}/portfolio/${addr}/history?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, { timeoutMs: 8000 }, 2); }
    catch (e: any) { if (e?.status === 404 || e?.status === 400) return empty(base, "empty"); if (!pages) return empty(base, "error", "Limitless didn't answer."); capped = true; break; }
    const d: any[] = j?.data ?? []; rows.push(...d); pages++;
    cursor = j?.nextCursor ?? "";
    if (!d.length || !cursor || (d.at(-1)?.blockTimestamp ?? 0) < Y0) break;
    if (pages >= MAX_PAGES) capped = true;
  }
  const N: any[] = []; const cats = new Map<string, { count: number; volumeUsd: number }>();
  let buys = 0;
  for (const r of rows) {
    const t = Number(r.blockTimestamp ?? 0); if (t < Y0) continue;
    if ((r.market?.collateral?.symbol ?? "USDC") !== "USDC") continue;
    const usd = Number(r.collateralAmount ?? 0) || 0; const st = String(r.strategy ?? "");
    const title = r.market?.title ?? "Market"; const key = r.market?.slug ?? r.market?.id ?? title;
    const resolved = r.market?.status === "RESOLVED" || !!r.market?.closed;
    if (/buy/i.test(st)) { buys++; N.push({ ...ev("limitless", t, usd, 0, "trade", title), key, settled: resolved }); bump(cats, /up or down|btc|eth|sol|xrp|doge|price/i.test(title) ? "Crypto price calls" : title, usd); }
    else if (/sell|claim|redeem|merge/i.test(st)) N.push({ ...ev("limitless", t, 0, usd, /claim|redeem/i.test(st) ? "win" : "trade", title), key, settled: true });
  }
  if (!N.length) return empty(base, "empty");
  const s = summarise(N);
  const _rows = rowsOf("limitless", addr.toLowerCase(), N);
  return {
    ...base, category: "prediction", status: "ok", bets: N.length, volumeUsd: r2(s.volumeUsd + N.filter((x) => x.outcome === "trade").reduce((a, x) => a + x.outUsd, 0)), pnlUsd: s.pnlUsd, wins: s.wins, losses: s.losses, months: s.months,
    bestWin: s.bestWin, worst: s.worst, favs: topN(cats, 4), events: [s.bestWin, s.worst].filter(Boolean).map((b) => ev("limitless", b!.at ?? 0, b!.profitUsd < 0 ? -b!.profitUsd : 0, b!.profitUsd > 0 ? b!.profitUsd : 0, b!.profitUsd > 0 ? "win" : "loss", b!.title)),
    extra: { buys, markets: s.groups },
    partial: capped ? { fetched: rows.length, total: null, why: `Very active wallet: we read your latest ${rows.length.toLocaleString("en-US")} Limitless rows.` } : null,
    ms: Date.now() - t0, _rows,
  };
}
