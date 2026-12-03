import type { ReaderOut, Row } from "./sync";
import { LEAGUES, in2026, r2, monthOf, bump, topN, empty, getJson } from "./types";
const J = "https://api.jup.ag/prediction/v1";
const MAX_ROWS = 4000;
const u = (x: any) => Number(x ?? 0) / 1e6;

export async function jupiter(wallet: string, deadline: number): Promise<ReaderOut> {
  const base = { id: "jupiter" as const, name: "Jupiter Prediction", chain: "Solana" as const, kind: "Prediction market" as const, wallet, betsLabel: "fills", pnlSource: "ours" as const,
    pnlHow: "", favLabel: "Top categories" };
  const t0 = Date.now();
  const prof = await getJson(`${J}/profiles/${wallet}`, { timeoutMs: 8000 }).catch((e) => (e?.status === 404 ? { none: true } : { error: true }));
  if (prof?.error) return empty(base, "error", "Jupiter's prediction API didn't answer.");
  if (prof?.none || !Number(prof?.trades ?? prof?.predictionsCount ?? 0)) return empty(base, "empty");
  const rows: any[] = []; let total: number | null = null, start = 0, stoppedEarly = false;
  const page = (s: number) => getJson(`${J}/history?ownerPubkey=${wallet}&start=${s}&end=${s + 100}`, { timeoutMs: 10000 });
  const first = await page(0).catch(() => null);
  if (!first) return empty(base, "error", "Jupiter's prediction API didn't answer.");
  rows.push(...first.data); total = first.pagination?.total ?? first.data.length; start = 100;
  while (start < Math.min(total!, MAX_ROWS)) {
    if (Date.now() > deadline - 2500) { stoppedEarly = true; break; }
    const batch = []; for (let k = 0; k < 5 && start < Math.min(total!, MAX_ROWS); k++, start += 100) batch.push(page(start).catch(() => null));
    const got = await Promise.all(batch);
    for (const g of got) if (g?.data) rows.push(...g.data);
    const last = rows.at(-1); if (last && last.timestamp < Date.UTC(2026, 0, 1) / 1000) break;
  }
  if (total! > MAX_ROWS && rows.length >= MAX_ROWS && rows.at(-1)?.timestamp >= Date.UTC(2026, 0, 1) / 1000) stoppedEarly = true;
  const y = rows.filter((r) => in2026(r.timestamp));
  const fills = y.filter((r) => r.eventType === "order_filled");
  if (!fills.length && !y.some((r) => r.realizedPnl)) return empty(base, "empty");
  const months = Array(12).fill(0);
  const cat = new Map<string, { count: number; volumeUsd: number }>(), ev = new Map<string, { count: number; volumeUsd: number }>();
  let vol = 0, fees = 0;
  for (const f of fills) {
    const usd = f.isBuy ? u(f.totalCostUsd) : u(f.grossProceedsUsd); vol += usd; fees += u(f.feeUsd);
    months[monthOf(f.timestamp)]++;
    const m = f.eventMetadata ?? {};
    bump(cat, niceCat(m.category, m.subcategory, m.tags), usd);
    bump(ev, m.title, usd);
  }
  const pnl = y.reduce((a, r) => a + u(r.realizedPnl), 0);
  const dup = new Map<string, number>();
  const _rows: Row[] = y.map((r) => {
    const fill = r.eventType === "order_filled"; const pl = u(r.realizedPnl);
    const base = `jupiter:${wallet}:${r.id ?? r.signature ?? `${r.timestamp}:${r.eventType}:${r.marketId ?? ""}:${r.totalCostUsd ?? r.grossProceedsUsd ?? r.realizedPnl ?? ""}`}`;
    const k = (dup.get(base) ?? 0) + 1; dup.set(base, k);
    return { raw_id: k > 1 ? `${base}:${k}` : base, time: r.timestamp, inUsd: r2(fill && r.isBuy ? u(r.totalCostUsd) : 0), outUsd: r2(fill && !r.isBuy ? u(r.grossProceedsUsd) : 0),
      outcome: r.eventType === "payout_claimed" ? "win" : r.eventType === "position_lost" ? "loss" : "trade", label: String(r.eventMetadata?.title ?? r.marketId ?? "Market").slice(0, 200), data: { type: r.eventType, pnl: r2(pl) } };
  });
  const wins = y.filter((r) => r.eventType === "payout_claimed").length, losses = y.filter((r) => r.eventType === "position_lost").length;
  const bw = y.filter((r) => u(r.realizedPnl) > 0).sort((a, b) => u(b.realizedPnl) - u(a.realizedPnl))[0];
  const wr = y.filter((r) => u(r.realizedPnl) < 0).sort((a, b) => u(a.realizedPnl) - u(b.realizedPnl))[0];
  return {
    ...base, status: "ok", bets: fills.length, volumeUsd: r2(vol), pnlUsd: r2(pnl), wins, losses, months,
    bestWin: bw ? { title: bw.eventMetadata?.title ?? bw.marketId, sub: bw.marketMetadata?.title ? `Backed ${bw.marketMetadata.title}` : undefined, profitUsd: r2(u(bw.realizedPnl)), at: bw.timestamp } : null,
    worst: wr ? { title: wr.eventMetadata?.title ?? wr.marketId, sub: wr.marketMetadata?.title ? `Backed ${wr.marketMetadata.title}` : undefined, profitUsd: r2(u(wr.realizedPnl)), at: wr.timestamp } : null,
    category: "prediction", favs: topN(cat, 5), markets: topN(ev, 3),
    partial: stoppedEarly ? { fetched: rows.length, total, why: `Very active wallet: we read your latest ${rows.length.toLocaleString("en-US")} of ${total!.toLocaleString("en-US")} Jupiter events.` } : null,
    crossCheck: { label: "Jupiter profile, all-time realised P&L", value: `$${r2(u(prof.realizedPnlUsd)).toLocaleString("en-US")} on $${r2(u(prof.totalVolumeUsd)).toLocaleString("en-US")} volume` },
    ms: Date.now() - t0, _rows,
  };
}
function niceCat(c?: string, sub?: string, tags?: string[]) {
  const s = (sub || "").toLowerCase();
  if (LEAGUES[s]) return LEAGUES[s];
  if (c === "sports" && sub) return sub.length <= 4 ? sub.toUpperCase() : sub[0].toUpperCase() + sub.slice(1);
  return c ? c[0].toUpperCase() + c.slice(1) : (tags?.[0] ?? "Other");
}
