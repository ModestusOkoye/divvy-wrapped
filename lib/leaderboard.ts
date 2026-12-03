import { lbPut, lbList } from "./lbstore";
import type { Wrap } from "./divvy";
import { SEEDS } from "./seeds";

export type Entry = {
  wallet: string; bets: number; settled: number; pnlUsd: number; bestWinUsd: number;
  bestWin: { token: string; profit: number; match: string } | null; streak: number; fanTeam: string | null; fanCount: number;
  archetype: string; updatedAt: string; source: "wrap" | "seed";
};
export type BoardId = "profit" | "bets" | "streak" | "bigwin" | "fan";
export const BOARDS: { id: BoardId; title: string; award: string; unit: string; value: (e: Entry) => number; ok: (e: Entry) => boolean }[] = [
  { id: "profit", title: "Biggest profit", award: "House Breaker", unit: "≈ USD today", value: (e) => e.pnlUsd, ok: (e) => e.settled > 0 },
  { id: "bets", title: "Most bets", award: "Iron Bettor", unit: "slips", value: (e) => e.bets, ok: (e) => e.bets > 0 },
  { id: "streak", title: "Longest win streak", award: "On Fire", unit: "wins in a row", value: (e) => e.streak, ok: (e) => e.streak > 0 },
  { id: "bigwin", title: "Biggest single win", award: "The One That Hit", unit: "≈ USD today", value: (e) => e.bestWinUsd, ok: (e) => e.bestWinUsd > 0 },
  { id: "fan", title: "Most loyal one-team fan", award: "Ultra", unit: "picks on one team", value: (e) => e.fanCount, ok: (e) => e.fanCount > 0 },
];

export function entryOf(w: Wrap, source: Entry["source"] = "wrap"): Entry {
  const l = w.leader;
  return { wallet: w.wallet, bets: l.bets, settled: l.settled, pnlUsd: l.pnlUsd, bestWinUsd: l.bestWinUsd, bestWin: l.bestWin, streak: l.streak, fanTeam: l.fanTeam, fanCount: l.fanCount, archetype: w.archetype.name, updatedAt: w.generatedAt, source };
}

export async function record(w: Wrap) {
  if (!w.totalBets) return;
  const e = entryOf(w, SEEDS.has(w.wallet) ? "seed" : "wrap");
  await lbPut("divvy", w.wallet, e, colsOf(e));
  cache = null;
}

const colsOf = (e: Entry) => ({ bets: e.bets, pnlUsd: e.pnlUsd, bestWinUsd: e.bestWinUsd, personality: e.archetype, updatedAt: e.updatedAt });
let cache: { at: number; list: Entry[] } | null = null;
export async function allEntries(): Promise<Entry[]> {
  if (cache && Date.now() - cache.at < 30_000) return cache.list;
  const list = (await lbList("divvy", colsOf)) as Entry[];
  cache = { at: Date.now(), list };
  return list;
}

export function boards(list: Entry[], n = 10) {
  return BOARDS.map((b) => {
    const rows = list.filter(b.ok).sort((x, y) => b.value(y) - b.value(x) || x.wallet.localeCompare(y.wallet));
    return { id: b.id, title: b.title, award: b.award, unit: b.unit, total: rows.length, rows: rows.slice(0, n).map((e, i) => ({ rank: i + 1, ...e, value: b.value(e) })) };
  });
}

export function standing(list: Entry[], wallet: string) {
  const me = list.find((e) => e.wallet === wallet);
  if (!me) return null;
  const others = list.filter((e) => e.wallet !== wallet && e.bets > 0);
  const fewer = others.filter((e) => e.bets < me.bets).length;
  const ranks = BOARDS.map((b) => {
    const rows = list.filter(b.ok).sort((x, y) => b.value(y) - b.value(x) || x.wallet.localeCompare(y.wallet));
    const idx = rows.findIndex((e) => e.wallet === wallet);
    return { id: b.id, title: b.title, award: b.award, rank: idx >= 0 ? idx + 1 : null, of: rows.length };
  });
  return { population: list.filter((e) => e.bets > 0).length, betsMoreThanPct: others.length ? fewer / others.length : null, ranks, badges: ranks.filter((r) => r.rank === 1).map((r) => r.award) };
}
