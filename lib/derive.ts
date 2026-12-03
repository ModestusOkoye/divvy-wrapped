import type { Wrap } from "./divvy";

export type SlipLite = Wrap["slips"][number];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const isWin = (o: SlipLite["o"]) => o === "win" || o === "halfWin";
const isLoss = (o: SlipLite["o"]) => o === "loss" || o === "halfLoss";
const r2 = (n: number) => Math.round(n * 1e6) / 1e6;

function partsIn(isoStr: string, tz: string) {
  const d = new Date(isoStr);
  if (isNaN(+d)) return null;
  try {
    const f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "numeric", hourCycle: "h23", month: "numeric", year: "numeric", day: "numeric" });
    const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
    return { hour: Number(p.hour) % 24, month: Number(p.month) - 1, year: Number(p.year), day: Number(p.day) };
  } catch {
    return { hour: d.getUTCHours(), month: d.getUTCMonth(), year: d.getUTCFullYear(), day: d.getUTCDate() };
  }
}
export function tzLabel(tz: string) {
  try {
    const n = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "short" }).formatToParts(new Date()).find((x) => x.type === "timeZoneName")?.value;
    return n ?? tz;
  } catch { return "UTC"; }
}
export const validTz = (tz?: string | null) => { if (!tz) return "UTC"; try { new Intl.DateTimeFormat("en", { timeZone: tz }); return tz; } catch { return "UTC"; } };

export type Bucket = "MORNING" | "AFTERNOON" | "NIGHT";
const bucketOf = (h: number): Bucket => (h >= 5 && h < 12 ? "MORNING" : h >= 12 && h < 18 ? "AFTERNOON" : "NIGHT");

export function derive(w: Wrap, tzRaw = "UTC") {
  const tz = validTz(tzRaw);
  const main = w.mainToken;
  const all = w.slips ?? [];
  const mainS = all.filter((s) => s.tok === main);
  const settledMain = mainS.filter((s) => s.o);
  const pnl = (s: SlipLite) => s.net - s.st;

  const B: Record<Bucket, { slips: number; settled: number; wins: number; decided: number; pnl: number; stakeSum: number; stakeN: number }> = {
    MORNING: { slips: 0, settled: 0, wins: 0, decided: 0, pnl: 0, stakeSum: 0, stakeN: 0 },
    AFTERNOON: { slips: 0, settled: 0, wins: 0, decided: 0, pnl: 0, stakeSum: 0, stakeN: 0 },
    NIGHT: { slips: 0, settled: 0, wins: 0, decided: 0, pnl: 0, stakeSum: 0, stakeN: 0 },
  };
  for (const s of all) {
    const p = s.k ? partsIn(s.k, tz) : null; if (!p) continue;
    const b = B[bucketOf(p.hour)]; b.slips++;
    if (s.tok === main) { b.stakeSum += s.st; b.stakeN++; if (s.o) { b.settled++; b.pnl += pnl(s); if (isWin(s.o)) { b.wins++; b.decided++; } else if (isLoss(s.o)) b.decided++; } }
  }
  const keys: Bucket[] = ["MORNING", "AFTERNOON", "NIGHT"];
  const argmax = (f: (k: Bucket) => number, ok: (k: Bucket) => boolean = () => true) => keys.filter(ok).sort((a, b) => f(b) - f(a))[0] ?? null;
  const rhythmTotal = keys.reduce((a, k) => a + B[k].slips, 0);
  const rhythm = rhythmTotal >= 3 ? {
    tz, tzLabel: tzLabel(tz), buckets: B,
    busiest: argmax((k) => B[k].slips)!,
    sharpest: argmax((k) => (B[k].decided ? B[k].wins / B[k].decided : -1), (k) => B[k].decided >= 3),
    boldest: argmax((k) => (B[k].stakeN ? B[k].stakeSum / B[k].stakeN : -1), (k) => B[k].stakeN >= 2),
  } : null;

  const months = Array.from({ length: 12 }, (_, i) => ({ i, name: MONTHS[i], slips: 0, settled: 0, pnl: 0, best: null as SlipLite | null, worst: null as SlipLite | null }));
  for (const s of all) {
    const p = s.e ? partsIn(s.e, tz) : null; if (!p) continue;
    const m = months[p.year === w.year ? p.month : p.year < w.year ? 0 : 11];
    m.slips++;
    if (s.tok === main && s.o) {
      m.settled++; m.pnl += pnl(s);
      if (pnl(s) > 0 && (!m.best || pnl(s) > pnl(m.best))) m.best = s;
      if (pnl(s) < 0 && (!m.worst || pnl(s) < pnl(m.worst))) m.worst = s;
    }
  }
  const active = months.filter((m) => m.slips > 0).map((m) => ({ ...m, pnl: r2(m.pnl) }));
  const bestMonth = active.filter((m) => m.settled > 0).sort((a, b) => b.pnl - a.pnl)[0] ?? null;
  const calendar = active.length >= 2 && bestMonth ? { months: active, best: bestMonth } : null;

  const topWins = settledMain.filter((s) => isWin(s.o)).sort((a, b) => pnl(b) - pnl(a)).slice(0, 3).map((s) => ({ ...s, profit: r2(pnl(s)) }));

  const singles = settledMain.filter((s) => s.legs === 0);
  const leagueM = new Map<string, { n: number; pnl: number; w: number }>();
  for (const s of singles) { if (!s.lg) continue; const x = leagueM.get(s.lg) ?? { n: 0, pnl: 0, w: 0 }; x.n++; x.pnl += pnl(s); if (isWin(s.o)) x.w++; leagueM.set(s.lg, x); }
  const leagues = [...leagueM.entries()].filter(([, x]) => x.n >= 3).sort((a, b) => b[1].pnl - a[1].pnl);
  const bestLeague = leagues[0] ? { name: leagues[0][0], slips: leagues[0][1].n, wins: leagues[0][1].w, pnl: r2(leagues[0][1].pnl), kind: "profit" as const }
    : w.favourites.leagues[0] ? { name: w.favourites.leagues[0].name, slips: w.favourites.leagues[0].count, wins: 0, pnl: 0, kind: "volume" as const } : null;
  const fan = w.favourites.teams[0] ?? null;
  let fanRecord: { w: number; l: number } | null = null;
  if (fan) { const fs = singles.filter((s) => s.tm === fan.name); fanRecord = { w: fs.filter((s) => isWin(s.o)).length, l: fs.filter((s) => isLoss(s.o)).length }; }
  const roi = (xs: SlipLite[]) => { const st = xs.reduce((a, s) => a + s.st, 0); return st ? xs.reduce((a, s) => a + pnl(s), 0) / st : null; };
  const parl = settledMain.filter((s) => s.legs > 0);
  const singleRoi = roi(singles), parlayRoi = roi(parl);
  const betType = singles.length || parl.length ? {
    winner: parl.length >= 2 && parlayRoi != null && (singleRoi == null || parlayRoi > singleRoi) ? ("Parlays" as const) : ("Singles" as const),
    singles: singles.length, parlays: parl.length, singleRoi, parlayRoi,
  } : null;
  const trophies = bestLeague || fan || betType ? { bestLeague, fan, fanRecord, betType } : null;

  const pnlAll = settledMain.reduce((a, s) => a + pnl(s), 0);
  const pnlParl = parl.reduce((a, s) => a + pnl(s), 0);
  const whatIf = parl.length >= 1 && singles.length >= 1 && Math.abs(pnlParl) > 1e-9 ? { actual: r2(pnlAll), withoutParlays: r2(pnlAll - pnlParl), parlayPnl: r2(pnlParl), parlays: parl.length, singles: singles.length, token: main } : null;

  return { tz, rhythm, calendar, topWins, trophies, whatIf };
}
export type Derived = ReturnType<typeof derive>;

export function shareLine(w: Wrap) {
  return w.totalBets || w.hilo ? `I was a ${w.archetype.name} on @DivvyBet this year 👀` : `My DivvyBet 2026 Wrapped 👀`;
}
export const ANTHEMS: Record<string, { title: string; line: string; bpm: number; file: string }> = {
  clutch: { title: "Last Minute Winner", line: "Your 2026 sounded like a stoppage-time comeback.", bpm: 140, file: "/audio/clutch.mp3" },
  streak: { title: "Heat Check", line: "Your 2026 sounded like a crowd that won't sit down.", bpm: 124, file: "/audio/streak.mp3" },
  parlay: { title: "Four Legs, No Brakes", line: "Your 2026 sounded like six tabs open at once.", bpm: 172, file: "/audio/parlay.mp3" },
  club: { title: "Away End", line: "Your 2026 sounded like the same chant, every matchday.", bpm: 108, file: "/audio/club.mp3" },
  volume: { title: "Open Every Market", line: "Your 2026 sounded like a ticker that never stops.", bpm: 130, file: "/audio/volume.mp3" },
  rookie: { title: "First Slip", line: "Your 2026 sounded like a warm-up with the lights on.", bpm: 86, file: "/audio/rookie.mp3" },
};
