export type PlatformId = "polymarket" | "jupiter" | "closer" | "gacha" | "divvy" | "limitless" | "myriad" | "riviera" | "phygitals" | "sportfun";
export type Category = "prediction" | "sports" | "casino" | "gacha" | "fantasy";
export const CATEGORY_OF: Record<PlatformId, Category> = { polymarket: "prediction", jupiter: "prediction", limitless: "prediction", myriad: "prediction", divvy: "sports", closer: "sports", riviera: "casino", gacha: "gacha", phygitals: "gacha", sportfun: "fantasy" };
export type NEvent = { platform: PlatformId; category: Category; time: number; inUsd: number; outUsd: number; outcome: "win" | "loss" | "push" | "open" | "pull" | "trade"; label: string; sub?: string };
export type Fav = { name: string; count: number; volumeUsd: number };
export type BestWin = { title: string; sub?: string; profitUsd: number; at?: number };
export type PlatformResult = {
  id: PlatformId; name: string; chain: string; kind: string; category?: Category;
  wallet: string;
  status: "ok" | "empty" | "error";
  note?: string;
  bets: number;
  betsLabel: string;
  volumeUsd: number;
  pnlUsd: number | null;
  pnlSource: "platform" | "ours";
  pnlHow: string;
  wins?: number; losses?: number;
  bestWin?: BestWin | null;
  worst?: BestWin | null;
  catSplit?: Partial<Record<Category, number>> | null;
  events?: NEvent[];
  extra?: Record<string, number | string | null>;
  favs: Fav[];
  favLabel: string;
  markets?: Fav[];
  months: number[];
  partial?: { fetched: number; total: number | null; why: string } | null;
  crossCheck?: { label: string; value: string } | null;
  gacha?: { pulls: number; spentUsd: number; buybackUsd: number; kept: number; keptValueUsd: number; soldBack: number; bestPull: { name: string; valueUsd: number; image?: string; category?: string } | null; categories: Fav[] };
  closer?: { markets: number; mapped: number; payouts: number; feesUsd: number; sports: Fav[] };
  ms?: number;
};
export const YEAR = 2026;
export const Y0 = Date.UTC(2026, 0, 1) / 1000, Y1 = Date.UTC(2027, 0, 1) / 1000;
export const in2026 = (sec: number) => sec >= Y0 && sec < Y1;
export const r2 = (n: number) => Math.round(n * 100) / 100;
export const monthOf = (sec: number) => new Date(sec * 1000).getUTCMonth();
export function topN(m: Map<string, { count: number; volumeUsd: number }>, n = 5, by: "count" | "volumeUsd" = "volumeUsd"): Fav[] {
  return [...m.entries()].map(([name, v]) => ({ name, count: v.count, volumeUsd: r2(v.volumeUsd) })).sort((a, b) => b[by] - a[by] || b.count - a.count).slice(0, n);
}
export function bump(m: Map<string, { count: number; volumeUsd: number }>, k: string | null | undefined, usd = 0) {
  if (!k) return; const v = m.get(k) ?? { count: 0, volumeUsd: 0 }; v.count++; v.volumeUsd += usd; m.set(k, v);
}
export const empty = (base: Pick<PlatformResult, "id" | "name" | "chain" | "kind" | "wallet" | "betsLabel" | "pnlHow" | "pnlSource" | "favLabel">, status: "empty" | "error", note?: string): PlatformResult =>
  ({ ...base, category: CATEGORY_OF[base.id], status, note, bets: 0, volumeUsd: 0, pnlUsd: null, favs: [], months: Array(12).fill(0) });
export const ev = (p: PlatformId, time: number, inUsd: number, outUsd: number, outcome: NEvent["outcome"], label: string, sub?: string): NEvent =>
  ({ platform: p, category: CATEGORY_OF[p], time, inUsd: r2(inUsd), outUsd: r2(outUsd), outcome, label, ...(sub ? { sub } : {}) });

export function summarise(rows: (NEvent & { key: string; settled?: boolean })[]) {
  const months = Array(12).fill(0); let vin = 0, vout = 0;
  const G = new Map<string, { label: string; sub?: string; inUsd: number; outUsd: number; t: number; settled: boolean }>();
  for (const r of rows) {
    if (!in2026(r.time)) continue;
    months[monthOf(r.time)]++; vin += r.inUsd; vout += r.outUsd;
    const g = G.get(r.key) ?? { label: r.label, sub: r.sub, inUsd: 0, outUsd: 0, t: 0, settled: false };
    g.inUsd += r.inUsd; g.outUsd += r.outUsd; g.t = Math.max(g.t, r.time); g.settled = g.settled || !!r.settled; G.set(r.key, g);
  }
  let wins = 0, losses = 0; let best: BestWin | null = null, worst: BestWin | null = null;
  for (const g of G.values()) {
    const net = g.outUsd - g.inUsd; if (!g.settled) continue;
    if (net > 0.005) wins++; else if (net < -0.005) losses++;
    if (net > 0 && (!best || net > best.profitUsd)) best = { title: g.label, sub: g.sub, profitUsd: r2(net), at: g.t };
    if (net < 0 && (!worst || net < worst.profitUsd)) worst = { title: g.label, sub: g.sub, profitUsd: r2(net), at: g.t };
  }
  return { months, volumeUsd: r2(vin), outUsd: r2(vout), pnlUsd: r2(vout - vin), wins, losses, bestWin: best, worst, groups: G.size };
}
export async function getJson(url: string, init: RequestInit & { timeoutMs?: number } = {}, tries = 3): Promise<any> {
  let last: any;
  for (let t = 0; t < tries; t++) {
    const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), init.timeoutMs ?? 12000);
    try {
      const r = await fetch(url, { ...init, signal: ac.signal, headers: { "user-agent": "divvy-wrapped/1.0 (fan prototype)", accept: "application/json", ...(init.headers ?? {}) } });
      if (r.status === 429 || r.status >= 500) { last = new Error(`HTTP ${r.status}`); await new Promise((s) => setTimeout(s, 700 * (t + 1))); continue; }
      const j = await r.json().catch(() => null);
      if (!r.ok) { const e: any = new Error(`HTTP ${r.status}`); e.status = r.status; e.body = j; throw e; }
      return j;
    } catch (e: any) { last = e; if (e?.status && e.status < 500 && e.status !== 429) throw e; await new Promise((s) => setTimeout(s, 500 * (t + 1))); }
    finally { clearTimeout(timer); }
  }
  throw last;
}

export const LEAGUES: Record<string, string> = {
  nba: "NBA", wnba: "WNBA", nfl: "NFL", mlb: "MLB", nhl: "NHL", cbb: "College basketball", cfb: "College football", ncaab: "College basketball", epl: "Premier League", ucl: "Champions League", uel: "Europa League", uecl: "Conference League",
  lal: "La Liga", laliga: "La Liga", bun: "Bundesliga", bundesliga: "Bundesliga", sea: "Serie A", seriea: "Serie A", fl1: "Ligue 1", ligue1: "Ligue 1", mls: "MLS", ere: "Eredivisie", por: "Primeira Liga", tur: "Süper Lig", bra: "Brasileirão", arg: "Argentina Primera", mex: "Liga MX",
  unl: "Nations League", fifwc: "World Cup", wc: "World Cup", fif: "International friendlies", sui: "Swiss Super League", nor: "Eliteserien", efl: "Championship", elc: "Championship", spl: "Scottish Prem", den: "Danish Superliga", bel: "Belgian Pro League", aus: "A-League", jap: "J-League", kor: "K League", sau: "Saudi Pro League",
  ufc: "UFC", box: "Boxing", atp: "ATP tennis", wta: "WTA tennis", golf: "Golf", f1: "Formula 1", cs2: "Counter-Strike", csgo: "Counter-Strike", lol: "League of Legends", val: "Valorant", dota2: "Dota 2",
  ipl: "IPL cricket", cricipl: "IPL cricket", cric: "Cricket", bkjpn: "Japan B.League", kbo: "KBO baseball", npb: "NPB baseball", euroleague: "EuroLeague", bkeur: "EuroLeague",
  btc: "Bitcoin", eth: "Ethereum", sol: "Solana", xrp: "XRP",
};

export function rowsOf(platform: PlatformId, wallet: string, N: (NEvent & { key: string })[]) {
  const n = new Map<string, number>();
  return N.map((x) => {
    const base = `${platform}:${wallet}:${x.time}:${x.key}:${x.outcome}:${x.inUsd}:${x.outUsd}`;
    const k = (n.get(base) ?? 0) + 1; n.set(base, k);
    return { raw_id: `${base}:${k}`.slice(0, 400), time: x.time, inUsd: x.inUsd, outUsd: x.outUsd, outcome: x.outcome, label: x.label, data: x.sub ? { sub: x.sub } : undefined };
  });
}
