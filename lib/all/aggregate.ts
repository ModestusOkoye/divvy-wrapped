import { store } from "../store";
import { PlatformResult, PlatformId, Fav, Category, CATEGORY_OF, BestWin, r2, YEAR } from "./types";
import { polymarket, isEvm } from "./polymarket";
import { jupiter } from "./jupiter";
import { gacha } from "./gacha";
import { closer } from "./closer";
import { divvy } from "./divvy-adapter";
import { limitless } from "./limitless";
import { myriad } from "./myriad";
import { riviera } from "./riviera";
import { phygitals } from "./phygitals";
import { sportfun } from "./sportfun";
import { isSol } from "./sol";
import { synced, touchWallets } from "./sync";
import { hasDb, trySql } from "../db";

export { isEvm, isSol };
export const ORDER: PlatformId[] = ["divvy", "closer", "polymarket", "jupiter", "limitless", "myriad", "riviera", "gacha", "phygitals", "sportfun"];
export const CATS: Category[] = ["sports", "prediction", "casino", "gacha", "fantasy"];
export const CAT_NAME: Record<Category, string> = { sports: "sports betting", prediction: "prediction markets", casino: "casino", gacha: "gacha packs", fantasy: "fantasy football" };
export type Personality = { id: string; name: string; line: string; why: string };
type Highlight = BestWin & { platform: PlatformId; platformName: string; category: Category };
export type AllWrap = {
  v: 2; key: string; sol: string | null; evm: string | null; year: number; generatedAt: string; ms: number; demo?: string;
  platforms: PlatformResult[]; active: PlatformId[];
  totals: { bets: number; volumeUsd: number; pnlUsd: number; pnlPlatforms: PlatformId[]; platforms: number; categories: number; wins: number; losses: number };
  mix: { cat: Category; usd: number; pct: number; bets: number; platforms: string[] }[];
  bestWin: Highlight | null; worst: Highlight | null;
  favs: Fav[]; months: number[]; monthCats: Record<Category, number[]>; busiestMonth: number | null;
  lines: string[];
  personality: Personality; pitch: { headline: string; line: string };
};
export const keyOf = (sol: string | null, evm: string | null) => `${sol ?? "-"}_${evm ? evm.toLowerCase() : "-"}`;
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const usd = (n: number) => `$${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`;
const n0 = (n: number) => n.toLocaleString("en-US");
const dot = (t: string) => (/[….?!]$/.test(t) ? t : t + ".");
const short = (t: string, n = 42) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);

function mergeSame(list: PlatformResult[]): PlatformResult {
  if (list.length === 1) return list[0];
  const [a] = list; const sum = (f: (p: PlatformResult) => number | undefined | null) => list.reduce((x, p) => x + (f(p) ?? 0), 0);
  const pnls = list.filter((p) => p.pnlUsd != null);
  const best = list.map((p) => p.bestWin).filter(Boolean).sort((x, y) => y!.profitUsd - x!.profitUsd)[0] ?? null;
  const worst = list.map((p) => p.worst).filter(Boolean).sort((x, y) => x!.profitUsd - y!.profitUsd)[0] ?? null;
  const favM = new Map<string, Fav>(); list.flatMap((p) => p.favs).forEach((f) => { const v = favM.get(f.name) ?? { name: f.name, count: 0, volumeUsd: 0 }; v.count += f.count; v.volumeUsd += f.volumeUsd; favM.set(f.name, v); });
  const extra: Record<string, any> = {}; list.forEach((p) => Object.entries(p.extra ?? {}).forEach(([k, v]) => { extra[k] = typeof v === "number" ? (extra[k] ?? 0) + v : extra[k] ?? v; }));
  const split: any = {}; list.forEach((p) => Object.entries(p.catSplit ?? {}).forEach(([k, v]) => (split[k] = (split[k] ?? 0) + (v as number))));
  return { ...a, wallet: list.map((p) => p.wallet).join(","), bets: sum((p) => p.bets), volumeUsd: r2(sum((p) => p.volumeUsd)), pnlUsd: pnls.length ? r2(pnls.reduce((x, p) => x + p.pnlUsd!, 0)) : null,
    wins: sum((p) => p.wins), losses: sum((p) => p.losses), months: a.months.map((_, i) => sum((p) => p.months[i])), bestWin: best, worst, extra,
    favs: [...favM.values()].sort((x, y) => y.volumeUsd - x.volumeUsd).slice(0, 5), catSplit: Object.keys(split).length ? split : null,
    gacha: a.gacha ? { ...a.gacha, pulls: sum((p) => p.gacha?.pulls), spentUsd: r2(sum((p) => p.gacha?.spentUsd)), buybackUsd: r2(sum((p) => p.gacha?.buybackUsd)), kept: sum((p) => p.gacha?.kept), keptValueUsd: r2(sum((p) => p.gacha?.keptValueUsd)), soldBack: sum((p) => p.gacha?.soldBack) } : undefined,
    partial: list.find((p) => p.partial)?.partial ?? null, note: list.map((p) => p.note).filter(Boolean)[0] };
}

function personality(w: Omit<AllWrap, "personality" | "pitch" | "lines">): Personality {
  const share = (c: Category) => w.mix.find((m) => m.cat === c)?.pct ?? 0;
  const top = w.mix[0];
  const closerBets = w.platforms.find((p) => p.id === "closer" && p.status === "ok")?.bets ?? 0;
  const rules: (Personality & { test: boolean })[] = [
    { id: "menace", name: "Category Hopper", line: "Packs at lunch, props at night, a spin before bed.", why: `money in ${w.totals.categories} different categories`, test: w.totals.categories >= 3 },
    { id: "ripper", name: "Pack Ripper", line: "Cards, chaos and one more pull.", why: `${share("gacha")}% of your money went on gacha packs`, test: share("gacha") >= 50 },
    { id: "livewire", name: "Live Wire", line: "Five-minute windows, zero patience.", why: `${Math.round((closerBets / (w.totals.bets || 1)) * 100)}% of everything you did was live Closer windows`, test: closerBets / (w.totals.bets || 1) >= 0.4 },
    { id: "oracle", name: "The Oracle", line: "You don't watch the news. You trade it.", why: `${share("prediction")}% of your money was on prediction markets`, test: share("prediction") >= 60 },
    { id: "roller", name: "High Roller", line: "Plinko is a strategy if you believe hard enough.", why: `${share("casino")}% of your money went through casino games`, test: share("casino") >= 40 },
    { id: "gaffer", name: "The Gaffer", line: "You don't back teams. You buy the players.", why: `${share("fantasy")}% of your money was fantasy player shares`, test: share("fantasy") >= 40 },
    { id: "sharp", name: "The Sharp", line: "You read the market better than most.", why: `up ${usd(w.totals.pnlUsd)} overall on ${usd(w.totals.volumeUsd)} in play`, test: w.totals.pnlUsd > 0 && w.totals.volumeUsd >= 500 },
    { id: "badbeat", name: "Bad Beat Club", line: "Every slip was one goal away from glory.", why: `${n0(w.totals.losses)} losses to ${n0(w.totals.wins)} wins, and you kept coming back`, test: w.totals.pnlUsd < 0 && w.totals.losses > w.totals.wins && w.totals.bets >= 20 },
    { id: "club", name: "Matchday Regular", line: "If there's a fixture, you've got a position.", why: `${share("sports")}% of your money was on sports`, test: share("sports") >= 50 },
    { id: "machine", name: "Volume Machine", line: "The order book knows your name.", why: `${n0(w.totals.bets)} bets, trades and pulls`, test: w.totals.bets >= 500 },
    { id: "caller", name: "Weekend Caller", line: "In for the big games, out for the rest.", why: `${n0(w.totals.bets)} moves`, test: w.totals.bets >= 20 },
  ];
  const hit = rules.find((r) => r.test);
  return hit ? { id: hit.id, name: hit.name, line: hit.line, why: hit.why } : { id: "rookie", name: "Rookie Season", line: "Every legend starts with a first ticket.", why: top ? "no other rule matched" : "nothing found yet" };
}

function lines(w: Omit<AllWrap, "personality" | "pitch" | "lines">): string[] {
  const P = (id: PlatformId) => w.platforms.find((p) => p.id === id && p.status === "ok");
  const out: string[] = [];
  const pulls = (P("gacha")?.gacha?.pulls ?? 0) + (P("phygitals")?.gacha?.pulls ?? 0);
  const sportsWin = [P("closer")?.bestWin, P("divvy")?.bestWin].filter((b) => b && b.profitUsd > 0).sort((a, b) => b!.profitUsd - a!.profitUsd)[0];
  const bw = w.bestWin;
  if (pulls && (sportsWin || bw)) out.push(`You ripped ${n0(pulls)} gacha pack${pulls === 1 ? "" : "s"} AND cashed ${usd((sportsWin ?? bw)!.profitUsd)} on ${dot(short((sportsWin ?? bw)!.title, 34))}`);
  const mb = (c: Category) => w.mix.find((m) => m.cat === c);
  const cas = mb("casino"), spo = mb("sports"), gac = mb("gacha"), fan = mb("fantasy"), pre = mb("prediction");
  if (cas && spo && spo.bets > 0 && cas.bets / spo.bets >= 3) out.push(`For every sportsbook slip you spun the casino ${n0(Math.round(cas.bets / spo.bets))} times.`);
  if (fan && gac && Number(P("sportfun")?.extra?.cashOutUsd ?? 0) > gac.usd) out.push(`Your fantasy cash-outs (${usd(Number(P("sportfun")!.extra!.cashOutUsd))}) beat everything you spent on packs (${usd(gac.usd)}).`);
  else if (pre && spo && pre.usd > spo.usd * 2) out.push(`You put ${n0(Math.round(pre.usd / Math.max(1, spo.usd)))}× more on predictions than on the sportsbook.`);
  const ri = P("riviera"); if (ri) out.push(ri.pnlUsd != null && ri.pnlUsd > 0 ? `${n0(ri.bets)} casino spins and you still beat the house by ${usd(ri.pnlUsd)}.` : `${n0(ri.bets)} casino spins, mostly ${String(ri.extra?.topGame ?? "slots").toLowerCase()}. The house says thanks for ${usd(ri.pnlUsd ?? 0)}.`);
  const sf = P("sportfun"); if (sf) out.push(`You owned a piece of ${n0(Number(sf.extra?.players ?? 0))} real footballers on Sport.fun across ${n0(sf.bets)} trades.`);
  const pm = P("polymarket"); if (pm && Number(pm.extra?.sportsShare ?? 0) >= 10) out.push(`${pm.extra!.sportsShare}% of your prediction money was secretly sports${pm.extra?.topSport ? `, mostly ${pm.extra.topSport}` : ""}.`);
  const ph = P("phygitals"); if (ph && !pulls) out.push(`${n0(ph.bets)} Phygitals packs opened.`);
  const cl = P("closer"); if (cl && cl.bets >= 20) out.push(`${n0(cl.bets)} live five-minute calls on Closer. Blink and you'd miss your own bet.`);
  if (w.worst) out.push(`${short(w.worst.title, 38)} cost you ${usd(w.worst.profitUsd)}. We don't talk about it.`);
  if (w.busiestMonth != null) { const cats = CATS.filter((c) => (w.monthCats[c]?.[w.busiestMonth!] ?? 0) > 0); out.push(`${MONTHS_LONG[w.busiestMonth]} was chaos: ${n0(w.months[w.busiestMonth])} moves${cats.length > 1 ? ` across ${cats.length} categories` : ""}.`); }
  if (w.totals.categories >= 2) out.push(`${w.totals.platforms} platforms, ${w.totals.categories} kinds of betting, one year.`);
  return [...new Set(out)];
}

function pitch(w: Omit<AllWrap, "pitch">): AllWrap["pitch"] {
  const onDivvy = w.active.includes("divvy");
  if (onDivvy) return { headline: "Run it back on DivvyBet.", line: "You already know the slip. 2027 starts on divvy.bet." };
  const top = w.mix[0]?.cat;
  if (top === "gacha") return { headline: "Swap packs for picks.", line: "DivvyBet is a Solana sportsbook: same wallet, real fixtures, odds before kick-off." };
  if (top === "casino") return { headline: "Same thrill. Real fixtures.", line: "DivvyBet is a sportsbook on Solana. Connect your wallet and back the games you watch." };
  if (top === "fantasy") return { headline: "You picked the players. Now back the match.", line: "DivvyBet is a sportsbook on Solana. Connect your wallet and bet the fixtures." };
  if (top === "prediction") return { headline: "Your calls deserve a slip.", line: "DivvyBet is a sportsbook on Solana. Take your predictions to real fixtures." };
  return { headline: "Your next ticket lives on DivvyBet.", line: "A sportsbook on Solana. Connect your wallet and take your calls to real fixtures." };
}

async function build(sols: string[], evms: string[], sol: string | null, evm: string | null, fresh = false): Promise<AllWrap> {
  const t0 = Date.now(); const deadline = t0 + 19_000;
  const divvyDeadline = t0 + 22_000;
  const jobs: Promise<PlatformResult>[] = [];
  const o = { fresh };
  await touchWallets([...sols, ...evms]);
  for (const s of sols) jobs.push(
    synced("divvy", s, () => divvy(s, divvyDeadline), o), synced("jupiter", s, () => jupiter(s, deadline), o),
    synced("closer", s, (c) => closer(s, deadline, c), { ...o, incremental: true }), synced("gacha", s, (c) => gacha(s, deadline, c), { ...o, incremental: true }),
    synced("phygitals", s, (c) => phygitals(s, deadline, c), { ...o, incremental: true }));
  for (const e of evms) jobs.push(
    synced("polymarket", e, () => polymarket(e, deadline), o), synced("limitless", e, () => limitless(e, deadline), o), synced("myriad", e, () => myriad(e, deadline), o),
    synced("riviera", e, (c) => riviera(e, deadline, c), { ...o, incremental: true }), synced("sportfun", e, (c) => sportfun(e, deadline, c), { ...o, incremental: true }));
  const settled = await Promise.allSettled(jobs);
  const raw = settled.map((s) => (s.status === "fulfilled" ? s.value : null)).filter(Boolean) as PlatformResult[];
  const platforms: PlatformResult[] = [];
  for (const id of ORDER) {
    const all = raw.filter((p) => p.id === id); if (!all.length) continue;
    const ok = all.filter((p) => p.status === "ok");
    platforms.push(ok.length ? { ...mergeSame(ok), category: CATEGORY_OF[id] } : all.find((p) => p.status === "error") ?? all[0]);
  }
  for (const p of platforms) { delete p.crossCheck; delete p.ms; }
  const ok = platforms.filter((p) => p.status === "ok");
  const withPnl = ok.filter((p) => p.pnlUsd != null);
  const mixM = new Map<Category, { usd: number; bets: number; platforms: Set<string> }>();
  for (const p of ok) {
    const split = p.catSplit && Object.keys(p.catSplit).length ? p.catSplit : { [p.category ?? CATEGORY_OF[p.id]]: p.volumeUsd };
    for (const [c, v] of Object.entries(split) as [Category, number][]) { if (!v) continue; const m = mixM.get(c) ?? { usd: 0, bets: 0, platforms: new Set() }; m.usd += v; m.platforms.add(p.name); mixM.set(c, m); }
    const m = mixM.get(p.category ?? CATEGORY_OF[p.id]) ?? { usd: 0, bets: 0, platforms: new Set<string>() }; m.bets += p.bets; m.platforms.add(p.name); mixM.set(p.category ?? CATEGORY_OF[p.id], m);
  }
  const totUsd = [...mixM.values()].reduce((a, m) => a + m.usd, 0) || 1;
  const mix = [...mixM.entries()].map(([cat, m]) => ({ cat, usd: r2(m.usd), pct: Math.round((m.usd / totUsd) * 100), bets: m.bets, platforms: [...m.platforms] })).filter((m) => m.usd > 0 || m.bets > 0).sort((a, b) => b.usd - a.usd);
  const diff = 100 - mix.reduce((a, m) => a + m.pct, 0); if (mix.length && diff) mix[0].pct += diff;
  if (mix.length > 1 && mix[0].pct >= 100) mix[0].pct = 99;
  const months = Array(12).fill(0); const monthCats = Object.fromEntries(CATS.map((c) => [c, Array(12).fill(0)])) as Record<Category, number[]>;
  ok.forEach((p) => p.months.forEach((n, i) => { months[i] += n; monthCats[p.category ?? CATEGORY_OF[p.id]][i] += n; }));
  const bm = months.some((n) => n) ? months.indexOf(Math.max(...months)) : null;
  const favMap = new Map<string, Fav>();
  for (const p of ok) if (p.category !== "gacha" && p.id !== "sportfun") for (const f of p.favs) { const v = favMap.get(f.name) ?? { name: f.name, count: 0, volumeUsd: 0 }; v.count += f.count; v.volumeUsd += f.volumeUsd; favMap.set(f.name, v); }
  const favs = [...favMap.values()].sort((a, b) => b.volumeUsd - a.volumeUsd || b.count - a.count).slice(0, 5).map((f) => ({ ...f, volumeUsd: r2(f.volumeUsd) }));
  const hl = (p: PlatformResult, b: BestWin): Highlight => ({ ...b, platform: p.id, platformName: p.name, category: p.category ?? CATEGORY_OF[p.id] });
  const bw = ok.filter((p) => p.category !== "gacha" && p.bestWin && p.bestWin.profitUsd > 0).map((p) => hl(p, p.bestWin!)).sort((a, b) => b.profitUsd - a.profitUsd)[0] ?? null;
  const ww = ok.filter((p) => p.worst && p.worst.profitUsd < 0).map((p) => hl(p, p.worst!)).sort((a, b) => a.profitUsd - b.profitUsd)[0] ?? null;
  const base = {
    v: 2 as const, key: keyOf(sol, evm), sol, evm: evm ? evm.toLowerCase() : null, year: YEAR, generatedAt: new Date().toISOString(), ms: Date.now() - t0,
    platforms, active: ok.map((p) => p.id),
    totals: { bets: ok.reduce((a, p) => a + p.bets, 0), volumeUsd: r2(ok.reduce((a, p) => a + p.volumeUsd, 0)), pnlUsd: r2(withPnl.reduce((a, p) => a + (p.pnlUsd ?? 0), 0)), pnlPlatforms: withPnl.map((p) => p.id), platforms: ok.length, categories: mix.length, wins: ok.reduce((a, p) => a + (p.wins ?? 0), 0), losses: ok.reduce((a, p) => a + (p.losses ?? 0), 0) },
    mix, bestWin: bw, worst: ww, favs, months, monthCats, busiestMonth: bm,
  };
  const withL = { ...base, lines: lines(base) };
  const withP = { ...withL, personality: personality(base) };
  return { ...withP, pitch: pitch(withP) };
}

const TTL = 15 * 60_000;
const mem = new Map<string, { at: number; data: AllWrap }>();
const inflight = new Map<string, Promise<AllWrap>>();
const split = (s: string | null) => (s ? s.split(",").filter(Boolean) : []);
export const DEMO = { sol: "2Rg7odgfs1CfxcvopAmUrjuQSjW2Pmg16eXTM7n2vkTN", evm: "0x3a899003f7523c4a8b8a553ae24eaf4916e39dcd,0x0a09a816b131c7a774710bda7617ea268d611d73,0x4f717a525f8dcbb0e3b30d92a998cf66f798d405" };
async function cacheGet(k: string, sk: string): Promise<AllWrap | null> {
  if (hasDb()) { const r = await trySql(`SELECT data FROM wrap_cache WHERE wallet_key = $1 AND year = $2`, [k, YEAR], 3000); if (r) return (r[0]?.data as AllWrap) ?? null; }
  return (await (await store()).get(sk).catch(() => null)) as AllWrap | null;
}
async function cacheSet(k: string, sk: string, data: AllWrap) {
  if (hasDb()) {
    const r = await trySql(`INSERT INTO wrap_cache (wallet_key, year, version, data, computed_at) VALUES ($1, $2, $3, $4::jsonb, now())
      ON CONFLICT (wallet_key) DO UPDATE SET year = EXCLUDED.year, version = EXCLUDED.version, data = EXCLUDED.data, computed_at = now()`, [k, YEAR, data.v, JSON.stringify(data)], 6000);
    if (r) return;
  }
  await (await store()).set(sk, data).catch(() => {});
}
export async function getAllWrap(sol: string | null, evm: string | null, fresh = false): Promise<AllWrap> {
  const k = keyOf(sol, evm); const sk = `all/v2/${YEAR}/${k}`;
  const ttl = (w: AllWrap) => (w.platforms.some((p) => p.status === "error" || (p.id === "sportfun" && p.partial?.why.includes("again"))) ? 90_000 : TTL);
  const hit = mem.get(k); if (!fresh && hit && Date.now() - hit.at < ttl(hit.data)) return hit.data;
  const cached: AllWrap | null = hit?.data ?? (await cacheGet(k, sk));
  if (!fresh && cached && cached.v === 2 && Date.now() - Date.parse(cached.generatedAt) < ttl(cached)) { mem.set(k, { at: Date.parse(cached.generatedAt), data: cached }); return cached; }
  if (inflight.has(k)) return inflight.get(k)!;
  const p = build(split(sol), split(evm), sol, evm, fresh).then(async (data) => {
    if (cached?.v === 2) data.platforms = data.platforms.map((pl) => (pl.status === "error" ? cached.platforms.find((c) => c.id === pl.id && c.status === "ok") ?? pl : pl));
    if (k === keyOf(DEMO.sol, DEMO.evm)) data.demo = "4 public wallets";
    mem.set(k, { at: Date.now(), data }); if (mem.size > 300) mem.delete(mem.keys().next().value as string);
    await cacheSet(k, sk, data);
    return data;
  }).finally(() => inflight.delete(k));
  inflight.set(k, p);
  return p;
}
