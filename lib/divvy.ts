import { store } from "./store";

const DIVVY = "https://api.divvy.bet";
const CASINO = "https://divvybet-casino-api-1.onrender.com";
const YEAR = 2026;
const PAGE = 200;
const CACHE_TTL_MS = 10 * 60 * 1000;

const WINDOW_MS = 10_000;
const MAX_IN_WINDOW = 25;
const stamps: number[] = [];
async function throttle() {
  for (;;) {
    const now = Date.now();
    while (stamps.length && now - stamps[0] > WINDOW_MS) stamps.shift();
    if (stamps.length < MAX_IN_WINDOW) { stamps.push(now); return; }
    await new Promise((r) => setTimeout(r, WINDOW_MS - (now - stamps[0]) + 25));
  }
}

let patient = false;
// DivvyBet's API times out (408) when many heavy slip queries for one wallet run at once,
// so at most MAX_LIVE requests are in flight at a time.
const MAX_LIVE = 4; let live = 0; const waiters: (() => void)[] = [];
async function slot<T>(f: () => Promise<T>): Promise<T> {
  if (live >= MAX_LIVE) await new Promise<void>((r) => waiters.push(r));
  live++;
  try { return await f(); } finally { live--; waiters.shift()?.(); }
}
async function getJSON(url: string, limited: boolean, tries = patient ? 7 : 4): Promise<any> {
  for (let i = 0; i < tries; i++) {
    if (limited) await throttle();
    const res = await slot(() => fetch(url, { headers: { "user-agent": "divvy-wrapped-prototype/0.1" }, cache: "no-store", signal: AbortSignal.timeout(20_000) })).catch(() => null);
    if (!res) { await new Promise((r) => setTimeout(r, 1500 * (i + 1))); continue; }
    if (res.status === 429 || res.status === 408 || res.status >= 500) { await new Promise((r) => setTimeout(r, 1500 * (i + 1))); continue; }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return res.json();
  }
  throw new Error(`gave up ${url}`);
}

type Game = {
  id: string; name: string; status: string; startsAt: string;
  sport: { id: string; name: string } | null; league: { id: string; name: string } | null;
  participants: { id: string; name: string; score: number | null }[];
};
type Slip = {
  id: string; houseId: string; signature: string; odds: string; points: string | null; betTypeId: number;
  betAmount: string; payoutAmount: string; netAmount: string; game: Game | null;
  parlays: { game: Game; odds: number; status: string; betTypeId: number }[] | null; createdAt: string;
};
type House = { id: string; name: string; address: string; token: string; price: number | null };

export function pickOf(betTypeId: number, g: Game | null): { side: "team" | "draw" | "over" | "under" | null; team?: string; market: string } {
  if (!g) return { side: null, market: "?" };
  const p = g.participants ?? [];
  switch (betTypeId) {
    case 0: return { side: "draw", market: "Moneyline" };
    case 1: case 3: case 5: return { side: "team", team: p[0]?.name, market: betTypeId === 1 ? "Moneyline" : "Handicap" };
    case 2: case 4: case 6: return { side: "team", team: p[1]?.name, market: betTypeId === 2 ? "Moneyline" : "Handicap" };
    case 7: case 9: return { side: "over", market: "Total" };
    case 8: case 10: return { side: "under", market: "Total" };
    default: return { side: null, market: "?" };
  }
}

export type Outcome = "win" | "loss" | "push" | "halfWin" | "halfLoss";

const EPS = 1e-6;
export function classify(stake: number, payout: number, net: number): Outcome {
  if (Math.abs(net) < EPS) return "loss";
  if (Math.abs(net - stake) < EPS) return "push";
  if (net > stake + EPS && Math.abs(net - payout) < 1e-4) return "win";
  if (net > stake) return "halfWin";
  return "halfLoss";
}

function tokenOf(h: { name: string }) { return h.name.replace(/-OLD$/, ""); }

let housesMem: { at: number; p: Promise<any> } | null = null;
async function fetchHouses(): Promise<House[]> {
  if (!housesMem || Date.now() - housesMem.at > CACHE_TTL_MS) { const p = getJSON(`${DIVVY}/houses`, true); housesMem = { at: Date.now(), p }; p.catch(() => (housesMem = null)); }
  const raw = await housesMem.p;
  const arr: any[] = Array.isArray(raw) ? raw : raw.items ?? raw.houses ?? [];
  return arr.map((h) => ({ id: String(h.id), name: String(h.name ?? h.id), address: String(h.address ?? ""), token: String(h.currencyTokenSymbol ?? tokenOf({ name: String(h.name ?? "") })), price: h.price != null && !isNaN(Number(h.price)) ? Number(h.price) : null }));
}

// Slips come newest-first (by createdAt). We only need 2026, so paging stops once a page reaches
// slips created before CUTOFF (a month of margin for early-2026 games bet in Dec 2025).
// Settled slips are cached per wallet+house; later visits fetch only the new top pages, and an
// unfinished first read resumes where it stopped instead of starting over.
const CUTOFF = Date.parse(`${YEAR - 1}-12-01T00:00:00Z`);
const BATCH = 4;
const created = (x: Slip) => Date.parse(x.createdAt);
async function fetchSlips(houseId: string, wallet: string, isActive: boolean) {
  const url = (skip: number) => `${DIVVY}/houses/${houseId}/slips?address=${wallet}&isActive=${isActive}&take=${PAGE}&skip=${skip}`;
  const dedupe = (xs: Slip[]) => { const seen = new Set<string>(); return xs.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true))); };
  const d0 = await getJSON(url(0), true);
  const meta: any = d0.meta ?? { count: d0.count, betAmount: d0.betAmount, payoutAmount: d0.payoutAmount, netAmount: d0.netAmount };
  const first: Slip[] = [...(d0.items ?? [])];
  const count = Number(meta?.count ?? 0);
  const ended = (xs: Slip[]) => xs.length < PAGE || (!isActive && xs.length > 0 && created(xs[xs.length - 1]) < CUTOFF);
  if (ended(first) || count <= first.length) return { meta, items: dedupe(first) };
  const ck = `dvs/v2/${houseId}/${wallet}`;
  const st = isActive ? null : await store();
  type C = { count: number; upto: number; done: boolean; items: Slip[] };
  const cache: C | null = st ? await st.get(ck).catch(() => null) : null;
  let items = dedupe([...first, ...(cache?.items ?? [])]);
  const save = async (upto: number, done: boolean) => { if (st) await st.set(ck, { count, upto, done, items: items.filter((x) => created(x) >= CUTOFF) } as C).catch(() => {}); };
  // How many more pages until the cutoff, judging by how much time the last page spanned.
  const guess = (pg: Slip[]) => {
    if (!stopAt || pg.length < 2) return BATCH;
    const a = created(pg[0]), b = created(pg[pg.length - 1]);
    return Math.max(1, Math.min(BATCH, Math.ceil((b - CUTOFF) / Math.max(1, a - b))));
  };
  let stopAt = false;
  const run = async (from: number, to: number, stopAtCutoff: boolean, onBatch: (reached: number, end: boolean) => Promise<void>) => {
    stopAt = stopAtCutoff; let n = guess(first);
    for (let k = from; k < to; k += PAGE * n) {
      const skips: number[] = []; for (let j = k; j < Math.min(to, k + PAGE * n); j += PAGE) skips.push(j);
      const pages = await Promise.all(skips.map((sk) => getJSON(url(sk), true).then((d) => (d.items ?? []) as Slip[])));
      n = guess(pages[pages.length - 1]);
      items = dedupe([...items, ...pages.flat()]);
      const end = pages.some((pg) => (stopAtCutoff ? ended(pg) : pg.length < PAGE));
      await onBatch(skips[skips.length - 1] + PAGE, end);
      if (end) return true;
    }
    return false;
  };
  if (!cache) {
    await run(PAGE, count, !isActive, async (r, end) => save(r, end || r >= count));
    return { meta, items };
  }
  // New slips land on top: fetch enough top pages to cover them, then (if the first read never
  // finished) carry on from where it stopped, shifted by the number of new slips.
  const delta = Math.max(0, count - cache.count);
  if (delta + 1 > PAGE) await run(PAGE, Math.min(count, delta + PAGE), false, async () => {});
  if (cache.done) { await save(count, true); return { meta, items }; }
  const from = Math.max(PAGE, Math.floor((cache.upto + delta) / PAGE) * PAGE);
  await run(from, count, true, async (r, end) => save(r, end || r >= count));
  return { meta, items };
}

async function fetchHilo(wallet: string) {
  const [bets, lb] = await Promise.all([
    getJSON(`${CASINO}/v1/hilo/bets/${wallet}?limit=100`, false).catch(() => null),
    getJSON(`${CASINO}/v1/hilo/leaderboard/${wallet}`, false).catch(() => null),
  ]);
  return { bets: Array.isArray(bets) ? bets : [], leaderboard: lb };
}

const HILO_DECIMALS: Record<string, { symbol: string; decimals: number }> = {
  DVYcTNFVGxePLgK8rUjViJvurRmTnD1FZUBR7puADymT: { symbol: "DVY", decimals: 9 },
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { symbol: "USDC", decimals: 6 },
};

function slipYear(s: Slip): number | null {
  const starts = s.game ? [s.game.startsAt] : (s.parlays ?? []).map((l) => l.game?.startsAt).filter(Boolean);
  if (!starts.length) return null;
  const last = starts.map((x) => Date.parse(x + (/(Z|[+-]\d\d:?\d\d)$/.test(x) ? "" : "Z"))).reduce((a, b) => Math.max(a, b));
  return new Date(last).getUTCFullYear();
}
function lastStart(s: Slip): string {
  const starts = s.game ? [s.game.startsAt] : (s.parlays ?? []).map((l) => l.game?.startsAt);
  return starts.filter(Boolean).sort().at(-1) ?? "";
}

const r2 = (n: number) => Math.round(n * 1e6) / 1e6;

export type TokenStats = {
  token: string; houses: string[]; priceNow: number | null; bets: number; settled: number; open: number;
  staked: number; returned: number; pnl: number; openStake: number;
  apiCheck: { houseId: string; apiCount: number; apiBet: number; apiNet: number; sumBet: number; sumNet: number; fetched: number }[];
};

export type Wrap = Awaited<ReturnType<typeof buildWrap>>;

export async function buildWrap(walletRaw: string) {
  const wallet = walletRaw.trim();
  const hiloP = fetchHilo(wallet);
  const houses = await fetchHouses();
  const perHouse = await Promise.all(
    houses.map(async (h) => {
      const [settled, active] = await Promise.all([fetchSlips(h.id, wallet, false), fetchSlips(h.id, wallet, true)]);
      return { h, settled, active };
    })
  );
  const hilo = await hiloP;
  const priceBy = new Map<string, number>();
  for (const h of houses) if (h.price != null && !priceBy.has(h.token)) priceBy.set(h.token, h.price);
  for (const st of ["USDC", "USDT"]) if (!priceBy.has(st)) priceBy.set(st, 1);

  const tokens = new Map<string, TokenStats>();
  const getTok = (t: string) => {
    if (!tokens.has(t)) tokens.set(t, { token: t, houses: [], priceNow: null, bets: 0, settled: 0, open: 0, staked: 0, returned: 0, pnl: 0, openStake: 0, apiCheck: [] });
    return tokens.get(t)!;
  };
  let allTimeSlips = 0;
  type S = Slip & { token: string; outcome?: Outcome; stake: number; payout: number; net: number; open: boolean };
  const s2026: S[] = [];
  for (const { h, settled, active } of perHouse) {
    const n = settled.items.length + active.items.length;
    allTimeSlips += Math.max(settled.items.length, Number(settled.meta?.count ?? 0)) + active.items.length;
    if (!n) continue;
    const t = getTok(h.token);
    t.houses.push(h.name);
    if (t.priceNow == null) t.priceNow = priceBy.get(h.token) ?? null;
    const sumBet = settled.items.reduce((a, s) => a + Number(s.betAmount), 0);
    const sumNet = settled.items.reduce((a, s) => a + Number(s.netAmount), 0);
    t.apiCheck.push({ houseId: h.id, apiCount: Number(settled.meta?.count ?? 0), apiBet: Number(settled.meta?.betAmount ?? 0), apiNet: Number(settled.meta?.netAmount ?? 0), sumBet: r2(sumBet), sumNet: r2(sumNet), fetched: settled.items.length });
    for (const [list, open] of [[settled.items, false], [active.items, true]] as const) {
      for (const s of list) {
        if (slipYear(s) !== YEAR) continue;
        const stake = Number(s.betAmount), payout = Number(s.payoutAmount), net = Number(s.netAmount);
        s2026.push({ ...s, token: h.token, stake, payout, net, open, outcome: open ? undefined : classify(stake, payout, net) });
      }
    }
  }

  for (const s of s2026) {
    const t = getTok(s.token);
    t.bets++;
    if (s.open) { t.open++; t.openStake += s.stake; continue; }
    t.settled++; t.staked += s.stake; t.returned += s.net; t.pnl += s.net - s.stake;
  }
  const tokenList = [...tokens.values()].filter((t) => t.bets > 0).map((t) => ({ ...t, staked: r2(t.staked), returned: r2(t.returned), pnl: r2(t.pnl), openStake: r2(t.openStake), usdNow: t.priceNow != null ? { staked: r2(t.staked * t.priceNow), pnl: r2(t.pnl * t.priceNow) } : null })).sort((a, b) => b.bets - a.bets);
  const main = tokenList[0]?.token ?? null;

  const settled = s2026.filter((s) => !s.open);
  const count = (o: Outcome) => settled.filter((s) => s.outcome === o).length;
  const record = { wins: count("win"), losses: count("loss"), pushes: count("push"), halfWins: count("halfWin"), halfLosses: count("halfLoss") };
  const decided = record.wins + record.losses;
  const winRate = decided ? record.wins / decided : null;

  const winsMain = settled.filter((s) => s.token === main && (s.outcome === "win" || s.outcome === "halfWin"));
  const best = winsMain.sort((a, b) => b.net - b.stake - (a.net - a.stake))[0];
  const describe = (s: S) => {
    if (s.game) {
      const p = s.game.participants;
      return { kind: "single" as const, match: s.game.name, league: s.game.league?.name ?? "", sport: s.game.sport?.name ?? "", startsAt: s.game.startsAt, score: p.length === 2 && p[0].score != null ? `${p[0].score}–${p[1].score}` : null, legs: 1 };
    }
    const legs = s.parlays ?? [];
    return { kind: "parlay" as const, match: `${legs.length}-leg parlay`, league: [...new Set(legs.map((l) => l.game?.league?.name))].slice(0, 2).join(" · "), sport: legs[0]?.game?.sport?.name ?? "", startsAt: lastStart(s), score: null, legs: legs.length, legNames: legs.map((l) => l.game?.name) };
  };
  const biggestWin = best ? { token: best.token, stake: r2(best.stake), odds: Number(best.odds), returned: r2(best.net), profit: r2(best.net - best.stake), outcome: best.outcome, signature: best.signature, ...describe(best) } : null;

  const sportC = new Map<string, number>(), leagueC = new Map<string, number>(), teamC = new Map<string, number>();
  const sideC = { team: 0, draw: 0, over: 0, under: 0 };
  const bump = (m: Map<string, number>, k?: string | null) => { if (k) m.set(k, (m.get(k) ?? 0) + 1); };
  let legsCounted = 0;
  for (const s of s2026) {
    const picks = s.game ? [{ g: s.game, t: s.betTypeId }] : (s.parlays ?? []).filter((l) => l.game).map((l) => ({ g: l.game, t: l.betTypeId }));
    for (const { g, t } of picks) {
      legsCounted++; bump(sportC, g.sport?.name); bump(leagueC, g.league?.name);
      const pk = pickOf(t, g);
      if (pk.side) sideC[pk.side]++;
      if (pk.side === "team") bump(teamC, pk.team);
    }
  }
  const top = (m: Map<string, number>, n = 3) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, c]) => ({ name, count: c, share: legsCounted ? c / legsCounted : 0 }));

  const parlays = s2026.filter((s) => !s.game && s.parlays?.length);
  const singles = s2026.length - parlays.length;
  const maxLegs = parlays.reduce((a, s) => Math.max(a, s.parlays!.length), 0);
  const chron = [...settled].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  let cur = 0, longest = 0, curL = 0, longestL = 0;
  for (const s of chron) {
    if (s.outcome === "win" || s.outcome === "halfWin") { cur++; longest = Math.max(longest, cur); curL = 0; }
    else if (s.outcome === "loss" || s.outcome === "halfLoss") { cur = 0; curL++; longestL = Math.max(longestL, curL); }
  }

  const monthC = new Map<number, number>();
  for (const s of s2026) { const d = new Date(lastStart(s) + "Z"); if (!isNaN(+d)) monthC.set(d.getUTCMonth(), (monthC.get(d.getUTCMonth()) ?? 0) + 1); }
  const busiest = [...monthC.entries()].sort((a, b) => b[1] - a[1])[0];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  const h26all = hilo.bets.filter((b: any) => String(b.joinedAt).startsWith(String(YEAR)));
  const h26 = h26all.filter((b: any) => b.game?.status === "Settled");
  const hiloTok = new Map<string, { symbol: string; rounds: number; staked: number; net: number; wins: number; best: number }>();
  let ups = 0, downs = 0; const mkt = new Map<string, number>();
  for (const b of h26) {
    const meta = HILO_DECIMALS[b.tokenMint] ?? { symbol: b.tokenMint.slice(0, 4), decimals: 0 };
    const f = 10 ** meta.decimals;
    const t = hiloTok.get(meta.symbol) ?? { symbol: meta.symbol, rounds: 0, staked: 0, net: 0, wins: 0, best: 0 };
    t.rounds++; t.staked += Number(b.amount) / f; const n = Number(b.netWinLoss) / f; t.net += n; if (n > 0) { t.wins++; t.best = Math.max(t.best, n); }
    hiloTok.set(meta.symbol, t);
    if (b.position === "Up") ups++; else if (b.position === "Down") downs++;
    bump(mkt, b.game?.predictionTokenSymbol);
  }
  const hiloTokList = [...hiloTok.values()].map((t) => ({ ...t, staked: r2(t.staked), net: r2(t.net), best: r2(t.best), priceNow: priceBy.get(t.symbol) ?? null }));
  const usdParts = [
    ...tokenList.map((t) => ({ what: `sportsbook ${t.token}`, staked: t.priceNow != null ? (t.staked + t.openStake) * t.priceNow : null, pnl: t.priceNow != null ? t.pnl * t.priceNow : null })),
    ...hiloTokList.map((t) => ({ what: `Hi-Lo ${t.symbol}`, staked: t.priceNow != null ? t.staked * t.priceNow : null, pnl: t.priceNow != null ? t.net * t.priceNow : null })),
  ];
  const priced = usdParts.filter((x) => x.staked != null);
  const usdToday = priced.length
    ? { staked: r2(priced.reduce((a, x) => a + (x.staked as number), 0)), pnl: r2(priced.reduce((a, x) => a + (x.pnl as number), 0)), unpriced: usdParts.filter((x) => x.staked == null).map((x) => x.what), source: `${DIVVY}/houses (price field)`, asOf: new Date().toISOString(), stableAssumedOneDollar: true }
    : null;
  const hiloOut = h26.length
    ? {
        rounds: h26.length, refunded: h26all.length - h26.length, capped: hilo.bets.length >= 100, ups, downs,
        favMarket: [...mkt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
        tokens: hiloTokList,
        lifetimeRounds: hilo.leaderboard ? Number(hilo.leaderboard.roundsPlayed) : null,
        lifetimeRank: hilo.leaderboard ? Number(hilo.leaderboard.rank) : null,
      }
    : null;

  const mainTok = tokenList[0];
  const posProfit = settled.filter((s) => s.token === main && s.net > s.stake).reduce((a, s) => a + (s.net - s.stake), 0);
  const teamTop = top(teamC, 1)[0];
  const parlayShare = s2026.length ? parlays.length / s2026.length : 0;
  const rules: { id: string; name: string; line: string; test: boolean; why: string }[] = [
    { id: "clutch", name: "Clutch Cash", line: "One ticket carried the whole season.", test: !!(biggestWin && mainTok && mainTok.pnl > 0 && biggestWin.token === main && posProfit > 0 && biggestWin.profit / posProfit >= 0.4), why: "biggest win ≥ 40% of all winning profit, and up on the year" },
    { id: "streak", name: "Streak Runner", line: "When you got hot, you stayed hot.", test: longest >= 6, why: `longest win streak ${longest}` },
    { id: "parlay", name: "Parlay Merchant", line: "Why bet one game when you can bet four?", test: parlays.length >= 5 && parlayShare >= 0.25, why: `${Math.round(parlayShare * 100)}% of slips were parlays` },
    { id: "club", name: "One-Club Fan", line: "Loyalty is a betting strategy too.", test: !!(teamTop && teamTop.count >= 8 && teamTop.share >= 0.12), why: teamTop ? `backed ${teamTop.name} in ${teamTop.count} of ${legsCounted} picks` : "" },
    { id: "volume", name: "Volume Merchant", line: "The house knows your name.", test: s2026.length >= 50, why: `${s2026.length} slips in ${YEAR}` },
  ];
  const hit = rules.find((r) => r.test);
  const archetype = hit ? { id: hit.id, name: hit.name, line: hit.line, why: hit.why } : { id: "rookie", name: "Rookie Season", line: "Every legend starts with a first slip.", why: "no other rule matched" };

  const iso = (x?: string) => (x ? (/(Z|[+-]\d\d:?\d\d)$/.test(x) ? x : x + "Z") : "");
  const slips = s2026.map((s) => {
    const legs = s.game ? [{ g: s.game, t: s.betTypeId }] : (s.parlays ?? []).filter((l) => l.game).map((l) => ({ g: l.game, t: l.betTypeId }));
    const starts = legs.map((l) => iso(l.g.startsAt)).filter(Boolean).sort();
    const pk = s.game ? pickOf(s.betTypeId, s.game) : null;
    const p = s.game?.participants ?? [];
    return {
      k: starts[0] ?? "", e: starts.at(-1) ?? "", tok: s.token, st: r2(s.stake), net: r2(s.net), pay: r2(s.payout), odds: Number(s.odds),
      o: s.open ? null : s.outcome!, legs: s.game ? 0 : legs.length,
      lg: s.game?.league?.name ?? null, sp: s.game?.sport?.name ?? null, m: s.game ? s.game.name : `${legs.length}-leg parlay`,
      tm: pk?.side === "team" ? pk.team ?? null : null, side: pk?.side ?? null,
      sc: s.game && p.length === 2 && p[0].score != null ? `${p[0].score}–${p[1].score}` : null,
      ln: s.game ? undefined : legs.slice(0, 6).map((l) => l.g.name), sig: s.signature, at: s.createdAt,
    };
  });

  const px = (t: string) => priceBy.get(t) ?? null;
  const pricedSettled = settled.filter((s) => px(s.token) != null);
  const pnlUsd = pricedSettled.reduce((a, s) => a + (s.net - s.stake) * px(s.token)!, 0);
  const bestUsd = pricedSettled.filter((s) => s.net > s.stake).map((s) => ({ s, v: (s.net - s.stake) * px(s.token)! })).sort((a, b) => b.v - a.v)[0];
  const leader = {
    bets: s2026.length, settled: settled.length, pnlUsd: r2(pnlUsd),
    bestWinUsd: bestUsd ? r2(bestUsd.v) : 0, bestWin: bestUsd ? { token: bestUsd.s.token, profit: r2(bestUsd.s.net - bestUsd.s.stake), match: bestUsd.s.game?.name ?? `${bestUsd.s.parlays?.length ?? 0}-leg parlay` } : null,
    streak: longest, fanTeam: top(teamC, 1)[0]?.name ?? null, fanCount: top(teamC, 1)[0]?.count ?? 0,
  };

  return {
    wallet, year: YEAR, generatedAt: new Date().toISOString(), slips, leader, prices: Object.fromEntries(priceBy),
    allTimeSlips, totalBets: s2026.length, open: s2026.filter((s) => s.open).length,
    mainToken: main, tokens: tokenList, record, winRate, biggestWin,
    favourites: { sports: top(sportC), leagues: top(leagueC), teams: top(teamC), picksCounted: legsCounted, sides: sideC },
    parlays: { count: parlays.length, singles, maxLegs, share: parlayShare },
    streaks: { longestWin: longest, longestLoss: longestL },
    busiestMonth: busiest ? { month: MONTHS[busiest[0]], bets: busiest[1] } : null,
    hilo: hiloOut, archetype, usdToday,
    sources: { sportsbook: `${DIVVY}/houses/{id}/slips`, hilo: `${CASINO}/v1/hilo/bets/{wallet}` },
  };
}

const mem = new Map<string, { at: number; data: Wrap }>();
const inflight = new Map<string, Promise<Wrap>>();
export const isWallet = (w: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(w);
const key = (w: string) => `wrap/v3/${YEAR}/${w}`;

export async function getWrap(wallet: string, fresh = false): Promise<Wrap> {
  const hit = mem.get(wallet);
  if (!fresh && hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;
  const cached: Wrap | null = hit?.data ?? (await (await store()).get(key(wallet)).catch(() => null));
  if (!fresh && cached && Date.now() - Date.parse(cached.generatedAt) < CACHE_TTL_MS) { mem.set(wallet, { at: Date.parse(cached.generatedAt), data: cached }); return cached; }
  if (inflight.has(wallet)) return inflight.get(wallet)!;
  const build = buildWrap(wallet).then(async (data) => {
    mem.set(wallet, { at: Date.now(), data });
    if (mem.size > 300) mem.delete(mem.keys().next().value as string);
    await (await store()).set(key(wallet), data).catch(() => {});
    return data;
  });
  build.catch(() => {});
  const p: Promise<Wrap> = (cached
    ? Promise.race([build, new Promise<never>((_, r) => setTimeout(() => r(new Error("refresh budget")), 18_000))]).catch(() => cached)
    : build
  ).finally(() => inflight.delete(wallet));
  inflight.set(wallet, p);
  return p;
}

// Used by the background function: rebuild a slow wallet without the page's time limit, then cache it.
export async function refreshWrap(wallet: string): Promise<Wrap> {
  patient = true;
  const data = await buildWrap(wallet);
  mem.set(wallet, { at: Date.now(), data });
  await (await store()).set(key(wallet), data).catch(() => {});
  return data;
}
