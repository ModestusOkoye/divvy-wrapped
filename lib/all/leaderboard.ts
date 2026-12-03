import { lbPut, lbGet, lbList } from "../lbstore";
import type { AllWrap } from "./aggregate";

export type AllEntry = { key: string; sol: string | null; evm: string | null; platforms: string[]; bets: number; volumeUsd: number; pnlUsd: number; bestWinUsd: number; pulls: number; categories?: string[]; combo?: string; wallets?: number; personality: string; updatedAt: string };
export const ALL_BOARDS: { id: string; title: string; award: string; unit: string; value: (e: AllEntry) => number }[] = [
  { id: "volume", title: "Most money traded", award: "Whale Watch", unit: "USD", value: (e) => e.volumeUsd },
  { id: "profit", title: "Biggest 2026 profit", award: "Sharpest Pick", unit: "USD", value: (e) => e.pnlUsd },
  { id: "bets", title: "Most bets & trades", award: "Iron Clicker", unit: "bets", value: (e) => e.bets },
  { id: "categories", title: "Most kinds of betting", award: "Category Hopper", unit: "categories", value: (e) => e.categories?.length ?? 0 },
  { id: "platforms", title: "Most platforms", award: "Multiverse", unit: "platforms", value: (e) => e.platforms.length },
  { id: "pulls", title: "Most packs ripped", award: "Pack Ripper", unit: "pulls", value: (e) => e.pulls },
  { id: "bigwin", title: "Biggest single win", award: "The One That Hit", unit: "USD", value: (e) => e.bestWinUsd },
];
export function entryOf(w: AllWrap): AllEntry {
  return { key: w.key, sol: w.sol, evm: w.evm, platforms: w.active, bets: w.totals.bets, volumeUsd: w.totals.volumeUsd, pnlUsd: w.totals.pnlUsd, bestWinUsd: w.bestWin?.profitUsd ?? 0,
    pulls: w.platforms.filter((p) => p.status === "ok").reduce((a, p) => a + (p.gacha?.pulls ?? 0), 0), categories: (w.mix ?? []).map((m) => m.cat),
    combo: w.platforms.filter((p) => p.status === "ok").map((p) => p.name).join(" + "), wallets: [w.sol, w.evm].flatMap((x) => (x ? x.split(",") : [])).length,
    personality: w.personality.name, updatedAt: w.generatedAt };
}
const colsOf = (e: AllEntry) => ({ sol: e.sol, evm: e.evm, bets: e.bets, volumeUsd: e.volumeUsd, pnlUsd: e.pnlUsd, bestWinUsd: e.bestWinUsd, pulls: e.pulls, categories: e.categories?.length ?? 0, platforms: e.platforms?.length ?? 0, personality: e.personality, updatedAt: e.updatedAt });
let cache: { at: number; list: AllEntry[] } | null = null;
export async function recordAll(w: AllWrap, test = false) {
  if (!w.totals.bets) return;
  const e = entryOf(w);
  if (test) { await lbPut("all-test", w.key, e, colsOf(e)); return; }
  if (w.demo) { await lbPut("all-demo", w.key, e, colsOf(e)); return; }
  await lbPut("all", w.key, e, colsOf(e)); cache = null;
}
export async function allEntries(): Promise<AllEntry[]> {
  if (cache && Date.now() - cache.at < 30_000) return cache.list;
  const list = (await lbList("all", colsOf)) as AllEntry[];
  cache = { at: Date.now(), list }; return list;
}
const sorted = (list: AllEntry[], b: (typeof ALL_BOARDS)[number]) => list.filter((e) => e.bets > 0 && (b.id !== "bigwin" || e.bestWinUsd > 0) && (b.id !== "pulls" || e.pulls > 0) && (b.id !== "categories" || (e.categories?.length ?? 0) > 0)).sort((x, y) => b.value(y) - b.value(x) || x.key.localeCompare(y.key));
export function allBoards(list: AllEntry[], n = 10) {
  return ALL_BOARDS.map((b) => { const rows = sorted(list, b); return { id: b.id, title: b.title, award: b.award, unit: b.unit, total: rows.length, rows: rows.slice(0, n).map((e, i) => ({ rank: i + 1, ...e, value: b.value(e) })) }; });
}
export type AllStanding = { population: number; volumeMoreThanPct: number | null; ranks: { id: string; title: string; award: string; rank: number | null; of: number }[]; badges: string[]; demo?: boolean };
export async function demoStanding(list: AllEntry[], key: string): Promise<AllStanding | null> {
  const d: AllEntry | null = (await lbGet("all-test", key, colsOf)) ?? (await lbGet("all-demo", key, colsOf)); if (!d) return null;
  const st = allStanding([...list.filter((e) => e.key !== key), d], key); if (!st) return null;
  return { ...st, population: st.population - 1, badges: [], demo: true };
}
export function allStanding(list: AllEntry[], key: string): AllStanding | null {
  const me = list.find((e) => e.key === key); if (!me) return null;
  const others = list.filter((e) => e.key !== key && e.bets > 0);
  const ranks = ALL_BOARDS.map((b) => { const rows = sorted(list, b); const i = rows.findIndex((e) => e.key === key); return { id: b.id, title: b.title, award: b.award, rank: i >= 0 ? i + 1 : null, of: rows.length }; });
  return { population: list.filter((e) => e.bets > 0).length, volumeMoreThanPct: others.length ? others.filter((e) => e.volumeUsd < me.volumeUsd).length / others.length : null, ranks, badges: ranks.filter((r) => r.rank === 1 && r.of > 1).map((r) => r.award) };
}
