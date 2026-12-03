import type { ReaderOut, Row } from "./sync";
import { LEAGUES, Y0, Y1, in2026, r2, monthOf, bump, topN, empty, getJson } from "./types";
const DATA = "https://data-api.polymarket.com/v2";
const GAMMA = "https://gamma-api.polymarket.com";
const CRYPTO = /bitcoin|ethereum|solana|\bxrp\b|\bbtc\b|\beth\b|\bsol\b|crypto|up or down|doge|bnb|hyperliquid/i;
const POLITICS = /election|president|trump|senate|congress|prime minister|governor|mayor|fed |rate cut|tariff|poll/i;
export const isEvm = (s: string) => /^0x[0-9a-fA-F]{40}$/.test(s);

export const sportOf = (slug: string) => { const p = (slug || "").split("-")[0].toLowerCase(); return ["btc","eth","sol","xrp"].includes(p) ? null : LEAGUES[p] ?? null; };

export async function polymarket(addr: string, deadline: number): Promise<ReaderOut> {
  const base = { id: "polymarket" as const, name: "Polymarket", chain: "Polygon" as const, kind: "Prediction market" as const, wallet: addr.toLowerCase(), betsLabel: "trades", pnlSource: "platform" as const,
    pnlHow: "", favLabel: "Most-traded" };
  const t0 = Date.now();
  let user = addr.toLowerCase();
  const prof = await getJson(`${GAMMA}/public-profile?address=${user}`, { timeoutMs: 5000 }, 1).catch(() => null);
  if (prof?.proxyWallet && isEvm(prof.proxyWallet)) user = prof.proxyWallet.toLowerCase();
  const series = await getJson(`${DATA}/user-pnl?user=${user}&interval=all&fidelity=1d`).catch((e) => ({ error: e }));
  if ((series as any).error) return empty({ ...base, wallet: user }, "error", "Polymarket's data server didn't answer.");
  const pts: any[] = series?.data?.points ?? [];
  if (!pts.length) return empty({ ...base, wallet: user }, "empty");
  const before = [...pts].reverse().find((p) => p.timestamp <= Y0);
  const end = [...pts].reverse().find((p) => p.timestamp < Y1) ?? pts.at(-1);
  const z = { position_pnl: 0, volume_usdc: 0, trade_count: 0 };
  const b = before ?? z;
  const trades = Math.max(0, (end.trade_count ?? 0) - (b.trade_count ?? 0));
  if (!trades) return empty({ ...base, wallet: user }, "empty");
  const pnl = (end.position_pnl ?? 0) - (b.position_pnl ?? 0);
  const vol = (end.volume_usdc ?? 0) - (b.volume_usdc ?? 0);
  const months = Array(12).fill(0);
  let prev = b.trade_count ?? 0;
  for (let m = 0; m < 12; m++) {
    const mEnd = Date.UTC(2026, m + 1, 1) / 1000;
    const p = [...pts].reverse().find((x) => x.timestamp < mEnd && x.timestamp >= Y0) ;
    const cur = p ? p.trade_count : prev;
    months[m] = Math.max(0, cur - prev); prev = Math.max(prev, cur);
  }
  const best = await getJson(`${DATA}/positions?user=${user}&status=CLOSED&sort=REALIZED_PNL&dir=DESC&limit=50`).catch(() => null);
  const bw = (best?.data ?? []).find((p: any) => p.realized_pnl > 0 && in2026(p.last_event_at ?? 0));
  const worstJ = await getJson(`${DATA}/positions?user=${user}&status=CLOSED&sort=REALIZED_PNL&sortDirection=ASC&limit=50`).catch(() => null);
  const ww = (worstJ?.data ?? []).find((p: any) => p.realized_pnl < 0 && in2026(p.last_event_at ?? 0));
  const ev = new Map<string, { count: number; volumeUsd: number }>(), sp = new Map<string, { count: number; volumeUsd: number }>(), cats = new Map<string, { count: number; volumeUsd: number }>();
  const _rows: Row[] = []; const dup = new Map<string, number>();
  let cursor = "", pages = 0, seen = 0, more = false, sportsUsd = 0, allUsd = 0;
  while (pages < 6 && Date.now() < deadline - 2500) {
    const j = await getJson(`${DATA}/trades?user=${user}&limit=1000&start=${Y0}&end=${Y1 - 1}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`).catch(() => null);
    if (!j?.data) break;
    for (const t of j.data) {
      if (t.timestamp) { const b = `polymarket:${user}:${t.transaction_hash ?? t.timestamp}:${t.token_id ?? t.asset ?? ""}:${t.side}:${t.size}`; const k = (dup.get(b) ?? 0) + 1; dup.set(b, k); _rows.push({ raw_id: k > 1 ? `${b}:${k}` : b, time: Number(t.timestamp), inUsd: r2(t.side === "BUY" ? (t.size ?? 0) * (t.price ?? 0) : 0), outUsd: r2(t.side === "SELL" ? (t.size ?? 0) * (t.price ?? 0) : 0), outcome: "trade", label: String(t.event_title || t.title || "Market").slice(0, 200), data: { outcome: t.outcome ?? null, price: t.price ?? null } }); }
      const usd = (t.size ?? 0) * (t.price ?? 0); seen++; allUsd += usd;
      bump(ev, t.event_title || t.title, usd);
      const s = sportOf(t.event_slug || t.slug); if (s) { bump(sp, s, usd); sportsUsd += usd; }
      bump(cats, s ?? (CRYPTO.test(`${t.event_slug} ${t.title}`) ? "Crypto prices" : POLITICS.test(`${t.event_slug} ${t.title}`) ? "Politics" : "Other markets"), usd);
    }
    pages++; more = !!j.pagination?.has_more; cursor = j.pagination?.next_cursor ?? "";
    if (!more || !cursor) break;
  }
  const favs = topN(cats, 5);
  return {
    ...base, wallet: user, status: "ok", bets: trades, volumeUsd: r2(vol), pnlUsd: r2(pnl), months,
    bestWin: bw ? { title: bw.event_title || bw.title, sub: `${bw.outcome}${bw.title && bw.title !== bw.event_title ? ` · ${bw.title}` : ""}`, profitUsd: r2(bw.realized_pnl), at: bw.last_event_at } : null,
    worst: ww ? { title: ww.event_title || ww.title, sub: `${ww.outcome}${ww.title && ww.title !== ww.event_title ? ` · ${ww.title}` : ""}`, profitUsd: r2(ww.realized_pnl), at: ww.last_event_at } : null,
    category: "prediction", catSplit: sportsUsd && allUsd ? { sports: r2(vol * (sportsUsd / allUsd)), prediction: r2(vol * (1 - sportsUsd / allUsd)) } : null,
    extra: { sportsShare: allUsd ? Math.round((sportsUsd / allUsd) * 100) : 0, topSport: topN(sp, 1)[0]?.name ?? null },
    favs, favLabel: "Where your money went",
    partial: more ? { fetched: seen, total: trades, why: `Favourites use your latest ${seen.toLocaleString("en-US")} trades of 2026.` } : null,
    crossCheck: { label: "Polymarket all-time P&L", value: `$${r2(pts.at(-1).position_pnl).toLocaleString("en-US")}` },
    markets: topN(ev, 3),
    ms: Date.now() - t0, _rows,
    ...(sportsUsd && allUsd && sportsUsd / allUsd >= 0.01 ? { note: `${Math.round((sportsUsd / allUsd) * 100)}% of your 2026 Polymarket money went on sports.` } : {}),
  };
}
