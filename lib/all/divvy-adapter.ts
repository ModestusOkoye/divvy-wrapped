import { getWrap } from "../divvy";
import { store } from "../store";

// A wallet with a long history can outlast the page's time limit. Hand it to a background
// function (up to 15 min) that finishes the read and caches it; the next visit is instant.
let origin = "";
export const setOrigin = (o: string) => { if (/^https:\/\//.test(o)) origin = o; };
async function kick(wallet: string) {
  const base = origin || process.env.URL || process.env.DEPLOY_PRIME_URL; if (!base) return;
  const st = await store(); const mk = `dvwarm/${wallet}`;
  const last = await st.get(mk).catch(() => null);
  if (last?.at && Date.now() - last.at < 10 * 60_000) return;
  const r = await fetch(`${base}/.netlify/functions/divvy-warm?w=${wallet}`, { method: "POST", signal: AbortSignal.timeout(2000) }).catch(() => null);
  if (r?.status === 202) await st.set(mk, { at: Date.now() }).catch(() => {});
}

import { r2, empty, bump, topN } from "./types";
import type { ReaderOut, Row } from "./sync";

export async function divvy(wallet: string, deadline: number): Promise<ReaderOut> {
  const base = { id: "divvy" as const, name: "DivvyBet", chain: "Solana" as const, kind: "Sportsbook" as const, wallet, betsLabel: "slips", pnlSource: "ours" as const,
    pnlHow: "", favLabel: "Top leagues" };
  const t0 = Date.now();
  const w = await Promise.race([getWrap(wallet), new Promise<null>((r) => setTimeout(() => r(null), Math.max(1000, deadline - Date.now() - 3500)))]).catch(() => null);
  if (!w) await kick(wallet).catch(() => {});
  if (!w) return empty(base, "error", "DivvyBet is still loading a long betting history for this wallet. Open the wrap again in a minute to finish.");
  if (!w.totalBets) return empty(base, "empty");
  const months = Array(12).fill(0); const lg = new Map<string, { count: number; volumeUsd: number }>(), tm = new Map<string, { count: number; volumeUsd: number }>();
  for (const s of w.slips) {
    const d = new Date(s.k); if (!isNaN(+d)) months[d.getUTCMonth()]++;
    const usd = s.st * ((w.prices as any)?.[s.tok] ?? 0);
    bump(lg, s.lg ?? (s.legs ? "Parlays" : s.sp), usd); if (s.tm) bump(tm, s.tm, usd);
  }
  const px = (t: string) => ((w.prices as any)?.[t] ?? 0) as number;
  const lost = w.slips.filter((s) => s.o && s.net < s.st && px(s.tok)).map((s) => ({ s, v: (s.net - s.st) * px(s.tok) })).sort((a, b) => a.v - b.v)[0];
  return {
    ...base, status: "ok", category: "sports",
    worst: lost ? { title: lost.s.m, sub: `${r2(lost.s.st)} ${lost.s.tok} stake${lost.s.sc ? ` · ended ${lost.s.sc}` : ""}`, profitUsd: r2(lost.v), at: Date.parse(lost.s.k) / 1000 || undefined } : null, bets: w.totalBets, volumeUsd: r2(w.usdToday?.staked ?? 0), pnlUsd: w.leader.settled ? r2(w.leader.pnlUsd) : null,
    wins: w.record.wins, losses: w.record.losses, months,
    bestWin: w.leader.bestWin ? { title: w.leader.bestWin.match, sub: `${w.leader.bestWin.profit} ${w.leader.bestWin.token} profit`, profitUsd: r2(w.leader.bestWinUsd) } : null,
    favs: topN(lg, 5), markets: topN(tm, 3),
    note: w.hilo ? `Plus ${w.hilo.rounds} Hi-Lo rounds (not counted here).` : undefined,
    ms: Date.now() - t0,
    _rows: w.slips.filter((s) => s.sig).map((s): Row => { const p = px(s.tok); const t = Math.floor(Date.parse(s.at || s.k) / 1000) || 0; return { raw_id: `divvy:${s.sig}`, time: t, inUsd: r2(s.st * p), outUsd: r2(s.pay * p), outcome: s.o == null ? "open" : String(s.o), label: String(s.m).slice(0, 200), data: { tok: s.tok, stake: s.st, payout: s.pay, odds: s.odds, league: s.lg } }; }).filter((r) => r.time > 0),
  };
}
