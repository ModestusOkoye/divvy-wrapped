// Blended multi-platform wrap slides (/all). One story across categories; platforms only appear as small supporting tags.
// Same rules as components/slides.tsx: written once for the live story (DOM + Motion) and the PNG cards (Satori):
// inline styles, every <div> with children is display:flex.
import type { ReactNode } from "react";
import type { AllWrap } from "@/lib/all/aggregate";
import type { PlatformId, Category } from "@/lib/all/types";
import type { AllStanding } from "@/lib/all/leaderboard";
import { C, F, col, In, Pill, Big, Txt, Eyebrow, fitBig, fitTxt, clip, Halftone, Rays, TicketShape, TornShape, Barcode, Tile, TileRow, IconTile, shade, W0, type Ctx } from "../kit";
import type { SlideDef } from "../slides";

export const CAT: Record<Category, { color: string; fg: string; name: string; short: string; icon: "ball" | "star" | "bolt" | "crown" | "badge" | "trophy" | "fire" }> = {
  sports: { color: C.green, fg: C.ink, name: "sports betting", short: "Sports", icon: "ball" },
  prediction: { color: C.amber, fg: C.ink, name: "prediction markets", short: "Predictions", icon: "star" },
  casino: { color: C.red, fg: "#fff", name: "casino", short: "Casino", icon: "fire" },
  gacha: { color: "#b7a6ff", fg: C.ink, name: "gacha packs", short: "Gacha", icon: "badge" },
  fantasy: { color: C.paper, fg: C.ink, name: "fantasy football", short: "Fantasy", icon: "trophy" },
};
export const PNAME: Record<PlatformId, string> = { divvy: "DivvyBet", polymarket: "Polymarket", jupiter: "Jupiter", closer: "Closer", gacha: "Collector Crypt", limitless: "Limitless", myriad: "Myriad", riviera: "Riviera", phygitals: "Phygitals", sportfun: "Sport.fun" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ORDERC: Category[] = ["sports", "prediction", "casino", "gacha", "fantasy"];
const Spacer = () => <div style={F({ flexGrow: 1 })} />;
const pl = (m: { pct: number; usd: number }) => (m.pct === 0 && m.usd > 0 ? "<1%" : `${m.pct}%`);
export const money = (n: number, sign = false) => {
  const a = Math.abs(n); const s = a >= 100000 ? `${(a / 1000).toFixed(0)}K` : a >= 10000 ? `${(a / 1000).toFixed(1)}K` : a.toLocaleString("en-US", { minimumFractionDigits: a < 100 ? 2 : 0, maximumFractionDigits: a < 100 ? 2 : 0 });
  return `${n < 0 ? "−" : sign && n > 0 ? "+" : ""}$${s}`;
};
const moneyFull = (n: number, sign = false) => `${n < 0 ? "−" : sign && n > 0 ? "+" : ""}$${Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (n: number) => n.toLocaleString("en-US");
const date = (t?: number) => (t ? new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");
export const ANTHEM_FOR: Record<string, string> = { menace: "/audio/parlay.mp3", ripper: "/audio/streak.mp3", livewire: "/audio/streak.mp3", club: "/audio/club.mp3", oracle: "/audio/clutch.mp3", roller: "/audio/parlay.mp3", gaffer: "/audio/club.mp3", sharp: "/audio/clutch.mp3", machine: "/audio/volume.mp3", caller: "/audio/club.mp3", badbeat: "/audio/streak.mp3", rookie: "/audio/rookie.mp3" };
export const shareLineAll = (w: AllWrap) => w.totals.bets
  ? `My 2026: ${money(w.totals.volumeUsd)} in play across ${w.totals.categories} kind${w.totals.categories === 1 ? "" : "s"} of betting${w.mix[0] ? `, ${pl(w.mix[0])} ${CAT[w.mix[0].cat].name}` : ""}. I'm a ${w.personality.name}. Next stop: @DivvyBet 👀`
  : "Unwrapped my 2026 betting year. Next stop: @DivvyBet 👀";
const tags = (ids: string[], n = 3) => (ids.length > n ? `${ids.slice(0, n).join(" · ")} +${ids.length - n}` : ids.join(" · "));

export function buildAllSlides(w: AllWrap, x: { standing?: AllStanding | null; actions?: ReactNode; cta?: ReactNode } = {}): SlideDef[] {
  const S: SlideDef[] = [];
  const ok = w.platforms.filter((p) => p.status === "ok");
  const nW = [w.sol, w.evm].filter(Boolean).join(",").split(",").filter(Boolean).length;
  const who = w.demo ? `demo · ${w.demo}` : [w.sol, w.evm].filter(Boolean).join(",").split(",").filter(Boolean).map((a) => `${a.slice(0, 4)}…${a.slice(-4)}`).slice(0, 3).join(" + ");
  const mix = w.mix ?? [];

  // ---------------- 1. title ----------------
  S.push({ id: "title", title: "Intro", bg: `radial-gradient(circle at 18% 12%, #00e49a 0%, #00a874 22%, #04402f 48%, ${C.ink} 78%)`, render: (c) => (
    <>
      <In c={c} i={0}><Pill c={c}>{w.demo ? "2026 · Demo wrap" : "2026 · Wrapped"}</Pill></In>
      <Spacer />
      <In c={c} i={1} from="pop" style={{ marginBottom: 20 * c.s }}><TileRow c={c} text="2026" size={74} kinds={["ball", "square", "outline", "pill"]} colors={[C.amber, C.red, "#fff", C.green]} /></In>
      <In c={c} i={2} style={col()}>
        <Big c={c} size={64}>Packs. Props.</Big>
        <Big c={c} size={64}>Parlays. Plinko.</Big>
        <Big c={c} size={64} color={C.green}>All of it.</Big>
      </In>
      <In c={c} i={3} style={{ marginTop: 14 * c.s }}><Txt c={c} size={14} w={500} color="#d6dbe4">{ok.length ? `Your whole betting year in one story, across ${ok.length} platform${ok.length === 1 ? "" : "s"}.` : `Nothing found for ${who} yet.`}</Txt></In>
      <In c={c} i={4} style={F({ marginTop: 14 * c.s, gap: 6 * c.s, flexWrap: "wrap" })}>
        {ORDERC.map((k) => { const on = mix.some((m) => m.cat === k); return <Pill key={k} c={c} size={10} bg={on ? CAT[k].color : "rgba(255,255,255,.12)"} fg={on ? CAT[k].fg : "#ffffff80"}>{`${on ? "● " : "○ "}${CAT[k].short}`}</Pill>; })}
      </In>
    </>
  ) });

  if (!ok.length) {
    S.push({ id: "empty", title: "Nothing found", bg: `linear-gradient(170deg, #1a1f2e, ${C.ink})`, render: (c) => (
      <>
        <In c={c} i={0}><Pill c={c}>Clean sheet</Pill></In>
        <Spacer />
        <In c={c} i={1} style={col()}><Big c={c} size={78}>No 2026</Big><Big c={c} size={78} color={C.amber}>bets found.</Big></In>
        <In c={c} i={2} style={{ marginTop: 14 * c.s }}><Txt c={c} size={13} w={500} color="#c9cfda">{`We checked ${w.platforms.map((p) => p.name).join(", ")}. ${w.platforms.some((p) => p.status === "error") ? "One or more didn't answer, so try again in a minute." : "Social-login users: copy the wallet address shown in each app's profile or deposit screen."}`}</Txt></In>
        <Spacer />
      </>
    ) });
    S.push(cta(w, x.cta));
    return S;
  }

  // ---------------- 2. money in play ----------------
  S.push({ id: "inplay", title: "Money in play", bg: `linear-gradient(165deg, #3dffbf 0%, ${C.green} 35%, #00a874 70%, #04402f 100%)`, light: true, render: (c) => {
    const v = money(w.totals.volumeUsd);
    const size = Math.min(92, Math.floor((W0 - 8 * v.length) / (v.length * 0.98)));
    return (
      <>
        <In c={c} i={0}><Pill c={c} bg={C.ink} fg="#fff">Money in play, 2026</Pill></In>
        <Spacer />
        <In c={c} i={1} from="pop"><TileRow c={c} text={v.replace("−", "-")} size={size} kinds={["pill", "square", "ball", "square"]} colors={["#fff", C.amber, C.red, "#fff"]} gap={6} /></In>
        <In c={c} i={2} style={{ marginTop: 18 * c.s }}><Big c={c} size={50} color={C.ink}>{w.totals.categories > 1 ? `on ${w.totals.categories} kinds` : "on one kind"}</Big></In>
        <In c={c} i={3}><Big c={c} size={50} color={C.ink}>of betting.</Big></In>
        <In c={c} i={4} rot={-1.5} style={{ marginTop: 20 * c.s, position: "relative", width: W0 * c.s, height: 96 * c.s }}>
          <TicketShape c={c} h={96} from="#ffffff" to="#d9fff0" rays={false} />
          <div style={col({ position: "relative", padding: `${16 * c.s}px ${24 * c.s}px`, gap: 5 * c.s, color: C.ink })}>
            <Txt c={c} size={16} w={900}>{`${num(w.totals.bets)} bets, trades, spins and pulls`}</Txt>
            <Txt c={c} size={11} w={700} color="#02060ea0">{clip(`From ${tags(ok.map((p) => p.name), 4)}.`, 70)}</Txt>
          </div>
        </In>
      </>
    );
  } });

  {
    const lineup = [...ok].sort((a, b) => b.volumeUsd - a.volumeUsd || b.bets - a.bets);
    const big = lineup.length > 6, rh = big ? 40 : 54;
    S.push({ id: "lineup", title: "Your lineup", bg: `linear-gradient(175deg, #0d4a36 0%, #072a20 50%, ${C.ink} 100%)`, render: (c) => (
      <>
        <div style={F({ position: "absolute", left: 0, right: 0, top: "38%", height: 2 * c.s, background: "rgba(255,255,255,.07)" })} />
        <div style={F({ position: "absolute", left: "50%", top: "38%", width: 150 * c.s, height: 150 * c.s, marginLeft: -75 * c.s, marginTop: -75 * c.s, borderRadius: 999, border: `${2 * c.s}px solid rgba(255,255,255,.07)` })} />
        <In c={c} i={0}><Pill c={c} bg={C.amber}>{"Team sheet · 2026"}</Pill></In>
        <In c={c} i={1} style={{ marginTop: 12 * c.s }}><Big c={c} size={56}>Your</Big></In>
        <In c={c} i={2}><Big c={c} size={56} color={C.green}>{lineup.length === 1 ? "home ground." : "starting lineup."}</Big></In>
        <In c={c} i={3} style={{ marginTop: 6 * c.s }}><Txt c={c} size={13} w={600} color="#d6dbe4">{lineup.length === 1 ? `One platform carried your whole year.` : `${lineup.length} platforms made the squad, ranked by money in play.`}</Txt></In>
        <Spacer />
        <div style={col({ gap: 6 * c.s })}>
          {lineup.map((p, i) => {
            const k = (p.category ?? "sports") as Category;
            return (
              <In key={p.id} c={c} i={4 + i} from="left" style={F({ alignItems: "center", gap: 10 * c.s, height: rh * c.s, padding: `0 ${12 * c.s}px 0 ${6 * c.s}px`, borderRadius: 12 * c.s, background: i === 0 ? "#ffffff" : "rgba(255,255,255,.08)", border: i === 0 ? "none" : `${1 * c.s}px solid rgba(255,255,255,.12)` })}>
                <div style={F({ width: (rh - 12) * c.s, height: (rh - 12) * c.s, borderRadius: 10 * c.s, background: CAT[k].color, alignItems: "center", justifyContent: "center", flexShrink: 0 })}>
                  <Txt c={c} size={big ? 14 : 18} w={900} color={CAT[k].fg}>{String(i + 1)}</Txt>
                </div>
                <div style={col({ flexGrow: 1, minWidth: 0 })}>
                  <Txt c={c} size={big ? 13.5 : 16} w={900} color={i === 0 ? C.ink : "#fff"}>{p.name}</Txt>
                  <Txt c={c} size={big ? 9 : 10.5} w={700} color={i === 0 ? "#02060e99" : "#ffffff90"}>{`${CAT[k].short} · ${num(p.bets)} ${p.betsLabel ?? "bets"}`}</Txt>
                </div>
                <Txt c={c} size={big ? 13 : 15} w={900} color={i === 0 ? C.ink : "#ffffffe0"}>{money(p.volumeUsd)}</Txt>
              </In>
            );
          })}
        </div>
        <Spacer />
      </>
    ) });
  }

  // ---------------- 3. the mix ----------------
  if (mix.length) {
    const top = mix[0];
    S.push({ id: "mix", title: "Your mix", bg: `linear-gradient(170deg, #12203a 0%, ${C.ink} 70%)`, render: (c) => (
      <>
        <In c={c} i={0}><Pill c={c}>What kind of bettor</Pill></In>
        <In c={c} i={1} style={{ marginTop: 12 * c.s }}><Big c={c} size={48}>You are</Big></In>
        <In c={c} i={2} from="pop" style={F({ alignItems: "flex-end", gap: 8 * c.s })}><Big c={c} size={112} color={CAT[top.cat].color}>{`${pl(top)}`}</Big></In>
        <In c={c} i={3}><Big c={c} size={fitBig(CAT[top.cat].name, 48, W0, 1)} color={CAT[top.cat].color}>{CAT[top.cat].name}.</Big></In>
        {mix.length > 1 ? <In c={c} i={4} style={{ marginTop: 8 * c.s }}><Txt c={c} size={14} w={700} color="#ffffffd0">{`…and ${mix.slice(1).map((m) => `${pl(m)} ${CAT[m.cat].short.toLowerCase()}`).join(", ")}.`}</Txt></In> : null}
        <Spacer />
        <In c={c} i={5} style={F({ height: 30 * c.s, borderRadius: 10 * c.s, overflow: "hidden", boxShadow: `0 ${4 * c.s}px 0 rgba(0,0,0,.35)` })}>
          {mix.map((m) => <div key={m.cat} style={F({ width: `${Math.max(2, m.pct)}%`, height: 30 * c.s, background: CAT[m.cat].color })} />)}
        </In>
        <div style={col({ gap: 6 * c.s, marginTop: 12 * c.s })}>
          {mix.map((m, i) => (
            <In key={m.cat} c={c} i={6 + i} from="left" style={F({ alignItems: "center", gap: 8 * c.s })}>
              <IconTile c={c} name={CAT[m.cat].icon} color={CAT[m.cat].color} size={26} />
              <div style={col({ flexGrow: 1 })}>
                <Txt c={c} size={12.5} w={900}>{`${pl(m)} ${CAT[m.cat].name}`}</Txt>
                <Txt c={c} size={9.5} w={700} color="#ffffff90">{clip(tags(m.platforms), 48)}</Txt>
              </div>
              <Txt c={c} size={12} w={900} color="#ffffffd0">{money(m.usd)}</Txt>
            </In>
          ))}
        </div>
        <Spacer />
      </>
    ) });
  }

  // ---------------- 4. bottom line (one number, receipt by category) ----------------
  const withPnl = ok.filter((p) => p.pnlUsd != null);
  if (withPnl.length) {
    const up = w.totals.pnlUsd >= 0;
    const byCat = ORDERC.map((k) => { const ps = withPnl.filter((p) => p.category === k); return { k, n: ps.length, v: ps.reduce((a, p) => a + (p.pnlUsd ?? 0), 0), names: ps.map((p) => p.name) }; }).filter((r) => r.n);
    const unscored = ok.filter((p) => p.pnlUsd == null).map((p) => p.name);
    const h = 64 + byCat.length * 30 + (unscored.length ? 18 : 0);
    S.push({ id: "bottom", title: "Bottom line", bg: up ? `linear-gradient(170deg, #0a7a5c 0%, ${C.deep} 45%, ${C.ink} 100%)` : `linear-gradient(170deg, ${C.red} 0%, #b8344a 40%, #3a0d1a 80%, ${C.ink} 100%)`, render: (c) => (
      <>
        <In c={c} i={0}><Pill c={c}>The bottom line</Pill></In>
        <In c={c} i={1} style={col({ marginTop: 12 * c.s })}>
          <Txt c={c} size={14} w={900} color="#ffffffc0">{up ? "All in, all out, you finished" : "All in, all out, the year cost you"}</Txt>
          <Big c={c} size={fitBig(money(w.totals.pnlUsd, true), 96, W0)} color={up ? C.green : "#fff"} style={{ marginTop: 6 * c.s }}>{money(w.totals.pnlUsd, true)}</Big>
        </In>
        <Spacer />
        <In c={c} i={2} from="drop" rot={1.2} style={{ position: "relative", width: W0 * c.s, height: h * c.s }}>
          <TornShape c={c} h={h} fill="#fffdf6" />
          <div style={col({ position: "relative", width: W0 * c.s, height: h * c.s, padding: `${16 * c.s}px ${16 * c.s}px`, color: C.ink, gap: 4 * c.s })}>
            <Eyebrow c={c} color="#02060e80">Receipt · 2026</Eyebrow>
            {byCat.map((r) => (
              <div key={r.k} style={F({ alignItems: "center", justifyContent: "space-between", height: 26 * c.s, borderBottom: `${1 * c.s}px dashed rgba(2,6,14,.18)` })}>
                <div style={F({ alignItems: "center", gap: 6 * c.s })}>
                  <div style={F({ width: 10 * c.s, height: 10 * c.s, borderRadius: 99, background: CAT[r.k].color })} />
                  <Txt c={c} size={12.5} w={900}>{CAT[r.k].short}</Txt>
                  <Txt c={c} size={9} w={700} color="#02060e80">{clip(r.names.join(", "), 28)}</Txt>
                </div>
                <Txt c={c} size={14} w={900} color={r.v >= 0 ? "#00a874" : C.red}>{money(r.v, true)}</Txt>
              </div>
            ))}
            {unscored.length ? <Txt c={c} size={9} w={700} color="#02060e80">{clip(`Not scored: ${unscored.join(", ")}`, 70)}</Txt> : null}
          </div>
        </In>
      </>
    ) });
  }

  // ---------------- 5. biggest win anywhere ----------------
  const slip = (id: string, title: string, b: NonNullable<AllWrap["bestWin"]>, good: boolean, pill: string, l1: string, l2: string, bg: string) => S.push({ id, title, bg, light: good, render: (c) => {
    const h = 196; const K = CAT[b.category];
    return (
      <>
        <In c={c} i={0}><Pill c={c} bg={good ? C.ink : "#fff"} fg={good ? "#fff" : C.ink}>{pill}</Pill></In>
        <In c={c} i={1} style={{ marginTop: 12 * c.s }}><Big c={c} size={50} color={good ? C.ink : "#fff"}>{l1}</Big></In>
        <In c={c} i={2}><Big c={c} size={50} color={good ? "#fff" : C.ink}>{l2}</Big></In>
        <Spacer />
        <In c={c} i={3} from="drop" rot={good ? -2 : 2} style={{ position: "relative", width: W0 * c.s, height: h * c.s }}>
          <TornShape c={c} h={h} fill={good ? "#fffdf6" : "#fff1f0"} />
          <div style={col({ position: "relative", width: W0 * c.s, height: h * c.s, padding: `${20 * c.s}px ${18 * c.s}px ${16 * c.s}px`, color: C.ink })}>
            <div style={F({ alignItems: "center", gap: 6 * c.s })}>
              <Pill c={c} size={10} bg={K.color} fg={K.fg}>{K.short}</Pill>
              <Txt c={c} size={10} w={700} color="#02060e80">{`${b.platformName}${b.at ? ` · ${date(b.at)}` : ""}`}</Txt>
            </div>
            <Txt c={c} size={fitTxt(clip(b.title, 60), 19, W0 * 1.6)} w={900} style={{ marginTop: 10 * c.s }}>{clip(b.title, 60)}</Txt>
            {b.sub ? <Txt c={c} size={11} w={700} color="#02060e99" style={{ marginTop: 4 * c.s }}>{clip(b.sub, 58)}</Txt> : null}
            <Spacer />
            <div style={F({ borderTop: `${1.5 * c.s}px dashed rgba(2,6,14,.25)`, marginBottom: 8 * c.s })} />
            <div style={F({ alignItems: "flex-end", justifyContent: "space-between" })}>
              <Barcode c={c} seed={b.title} w={120} h={22} />
              <div style={col({ alignItems: "flex-end" })}>
                <Big c={c} size={fitBig(moneyFull(b.profitUsd, true), 44, 170)} color={good ? "#00a874" : C.red}>{moneyFull(b.profitUsd, true)}</Big>
                <Eyebrow c={c} color="#02060e80">{good ? "profit" : "gone"}</Eyebrow>
              </div>
            </div>
          </div>
        </In>
        <Spacer />
      </>
    );
  } });
  if (w.bestWin) slip("bestwin", "Biggest win", w.bestWin, true, "The one that hit", "Biggest win", "anywhere.", `linear-gradient(165deg, #ffd27a 0%, ${C.amber} 40%, #ff8a3d 100%)`);
  if (w.worst) slip("worst", "Worst beat", w.worst, false, "Worst beat", "And the one", "that didn't.", `linear-gradient(170deg, ${C.red} 0%, #ff6f6a 45%, #b8344a 100%)`);

  // ---------------- 6. one-liners ----------------
  const L = (w.lines ?? []).slice(0, 5);
  if (L.length) {
    const stick = [["#fff", C.ink, -2.2], [C.ink, "#fff", 1.6], [C.green, C.ink, -1.2], ["#fffaf0", C.ink, 2], ["#b7a6ff", C.ink, -1.4]] as const;
    S.push({ id: "lines", title: "Only you", bg: `linear-gradient(170deg, ${C.red} 0%, #ff6f6a 38%, #ff9a5c 72%, ${C.amber} 100%)`, render: (c) => (
      <>
        <In c={c} i={0}><Pill c={c}>Only you</Pill></In>
        <In c={c} i={1} style={{ marginTop: 12 * c.s }}><Big c={c} size={46}>Things that</Big></In>
        <In c={c} i={2}><Big c={c} size={46} color={C.ink}>happened.</Big></In>
        <Spacer />
        <div style={col({ gap: 10 * c.s })}>
          {L.map((t, i) => (
            <In key={i} c={c} i={3 + i} from={i % 2 ? "right" : "left"} rot={stick[i][2]} style={col({ background: stick[i][0], color: stick[i][1], borderRadius: 16 * c.s, padding: `${10 * c.s}px ${14 * c.s}px`, boxShadow: `0 ${4 * c.s}px 0 rgba(0,0,0,.4)`, position: "relative", overflow: "hidden" })}>
              <Halftone c={c} color="rgba(2,6,14,.07)" />
              <Txt c={c} size={fitTxt(t, 15, W0 * 2.2)} w={900} style={{ position: "relative" }}>{t}</Txt>
            </In>
          ))}
        </div>
        <Spacer />
      </>
    ) });
  }

  // ---------------- 7. busiest month across everything ----------------
  if (w.busiestMonth != null) {
    S.push({ id: "months", title: "Your rhythm", bg: `linear-gradient(175deg, #13284a 0%, #0a1426 45%, ${C.ink} 100%)`, render: (c) => {
      const max = Math.max(...w.months) || 1; const bm = w.busiestMonth!;
      const cats = ORDERC.filter((k) => (w.monthCats?.[k] ?? []).some((n) => n));
      return (
        <>
          <In c={c} i={0}><Pill c={c}>Your busiest month</Pill></In>
          <In c={c} i={1} style={{ marginTop: 12 * c.s }}><Big c={c} size={fitBig(MONTHS_LONG[bm], 74)} color={C.green}>{MONTHS_LONG[bm]}</Big></In>
          <In c={c} i={2} style={{ marginTop: 6 * c.s }}><Txt c={c} size={13} w={700} color="#ffffffb0">{`${num(w.months[bm])} moves that month.`}</Txt></In>
          <Spacer />
          <In c={c} i={3} style={F({ alignItems: "flex-end", gap: 4 * c.s, height: 200 * c.s })}>
            {w.months.map((n, i) => (
              <div key={i} style={col({ flex: 1, alignItems: "center", justifyContent: "flex-end", height: 200 * c.s, gap: 4 * c.s })}>
                <div style={col({ width: "100%", height: Math.max(3, (n / max) * 170) * c.s, borderRadius: 6 * c.s, overflow: "hidden", background: "rgba(255,255,255,.08)", justifyContent: "flex-end", ...(i === bm ? { border: `${2 * c.s}px solid #fff` } : {}) })}>
                  {n ? cats.map((k) => { const v = w.monthCats[k][i]; return v ? <div key={k} style={F({ width: "100%", height: `${(v / n) * 100}%`, background: CAT[k].color })} /> : null; }) : null}
                </div>
                <Txt c={c} size={8.5} w={900} color={i === bm ? "#fff" : "#ffffff90"}>{MONTHS[i].slice(0, 1)}</Txt>
              </div>
            ))}
          </In>
          <In c={c} i={4} style={F({ marginTop: 10 * c.s, gap: 5 * c.s, flexWrap: "wrap" })}>
            {cats.map((k) => <Pill key={k} c={c} size={9} bg={CAT[k].color} fg={CAT[k].fg}>{CAT[k].short}</Pill>)}
          </In>
          <Spacer />
        </>
      );
    } });
  }

  // ---------------- 8. personality ----------------
  S.push({ id: "personality", title: "Betting personality", bg: `linear-gradient(175deg, #fffaf0 0%, ${C.paper} 55%, #e6dfcf 100%)`, light: true, render: (c) => (
    <>
      <In c={c} i={0}><Pill c={c} bg={C.ink} fg="#fff">Your betting personality</Pill></In>
      <Spacer />
      <In c={c} i={1} from="pop" rot={-3} style={{ position: "relative", width: W0 * c.s, height: 260 * c.s }}>
        <TicketShape c={c} h={260} from="#ffd27a" to={C.amber} />
        <div style={col({ position: "relative", width: W0 * c.s, height: 260 * c.s, padding: `${24 * c.s}px ${24 * c.s}px`, color: C.ink, justifyContent: "center" })}>
          <Eyebrow c={c} color="#02060e90">2026 · your betting personality</Eyebrow>
          <Big c={c} size={fitBig(w.personality.name, 76, W0 - 48, 2)} color={C.ink} style={{ marginTop: 8 * c.s }}>{w.personality.name}</Big>
          <Txt c={c} size={15} w={900} style={{ marginTop: 10 * c.s }}>{w.personality.line}</Txt>
          <div style={F({ marginTop: 10 * c.s, gap: 5 * c.s, flexWrap: "wrap" })}>
            {mix.slice(0, 4).map((m) => <Pill key={m.cat} c={c} size={9} bg={CAT[m.cat].color} fg={CAT[m.cat].fg}>{`${pl(m)} ${CAT[m.cat].short}`}</Pill>)}
          </div>
          <Txt c={c} size={10.5} w={700} color="#02060e90" style={{ marginTop: 8 * c.s }}>{clip(`Why: ${w.personality.why}`, 90)}</Txt>
        </div>
      </In>
      <Spacer />
    </>
  ) });

  // ---------------- 9. leaderboard ----------------
  const st = x.standing;
  S.push({ id: "rank", title: "Leaderboard", bg: `radial-gradient(circle at 50% 30%, #3dffbf 0%, ${C.green} 30%, #00a874 65%, #04402f 100%)`, light: true, render: (c) => {
    const best = st?.ranks.filter((r) => r.rank).sort((a, b) => a.rank! / Math.max(1, a.of) - b.rank! / Math.max(1, b.of) || a.rank! - b.rank!)[0];
    const pct = st?.volumeMoreThanPct;
    const tiny = !!st && !st.demo && st.population < 5;
    const head: [string, string, string] = tiny ? ["You got here", "early.", st!.population <= 1 ? "First wallet on the board. Ranks fill in as more people open their wrap." : `Only ${num(st!.population)} wallets on the board so far. Ranks get real as more people open theirs.`]
      : st?.demo && pct != null ? ["If this were one person: more in play than", `${Math.round(pct * 100)}%`, `of the ${num(st.population)} real wallets on the board. (Demos aren't ranked.)`]
      : pct != null && pct >= 0.5 ? ["More money in play than", `${Math.round(pct * 100)}%`, st!.population - 1 === 1 ? "of the other wallet that has opened this wrap." : `of the ${num(st!.population - 1)} other wallets that have opened this wrap.`]
      : best ? [best.title, `#${best.rank}`, `out of ${num(best.of)} wallets that have opened this wrap.`] : ["You're on", "the board.", "Ranks fill in as more people open their wrap."];
    return (
      <>
        <In c={c} i={0}><Pill c={c} bg={C.ink} fg="#fff">Where you rank</Pill></In>
        <In c={c} i={1} style={{ marginTop: 12 * c.s }}><Big c={c} size={fitBig(head[0], 46, W0, 2)} color={C.ink}>{head[0]}</Big></In>
        <In c={c} i={2}><Big c={c} size={head[1].length > 6 ? 54 : 96} color="#fff">{head[1]}</Big></In>
        <In c={c} i={3} style={{ marginTop: 6 * c.s }}><Txt c={c} size={12} w={700} color="#02060eb0">{head[2]}</Txt></In>
        <Spacer />
        <div style={col({ gap: 6 * c.s })}>
          {(tiny ? [] : st?.ranks ?? []).map((r, i) => (
            <In key={r.id} c={c} i={4 + i} from="right" style={F({ alignItems: "center", gap: 10 * c.s, background: r.rank === 1 ? C.ink : "rgba(255,255,255,.55)", color: r.rank === 1 ? "#fff" : C.ink, borderRadius: 12 * c.s, padding: `${7 * c.s}px ${10 * c.s}px` })}>
              <Tile c={c} ch={r.rank && r.rank < 100 ? String(r.rank) : "–"} size={28} kind={r.rank === 1 ? "ball" : "square"} color={r.rank === 1 ? C.amber : [C.green, C.amber, "#b7a6ff", C.red, "#fff", C.paper][i % 6]} />
              <Txt c={c} size={13} w={900} style={{ flexGrow: 1 }}>{r.title}</Txt>
              <Txt c={c} size={11} w={700} color={r.rank === 1 ? "#ffffffb0" : "#02060ea0"}>{r.rank ? `of ${r.of}` : "—"}</Txt>
            </In>
          ))}
        </div>
        {st?.badges.length ? <In c={c} i={11} style={{ marginTop: 10 * c.s }}><Txt c={c} size={11} w={900} color={C.ink}>{`👑 Badges: ${st.badges.join(" · ")}`}</Txt></In> : null}
        <Spacer />
      </>
    );
  } });

  // ---------------- 10. recap ----------------
  S.push({ id: "recap", title: "Recap", bg: `radial-gradient(circle at 15% 5%, #0d4a3a 0%, #071a1a 35%, ${C.ink} 75%)`, render: (c) => {
    const pulls = ok.reduce((a, p) => a + (p.gacha?.pulls ?? 0), 0);
    const stats: [string, string, string][] = [
      ["In play", money(w.totals.volumeUsd), C.amber], ...(w.totals.pnlPlatforms?.length ? [["Profit/loss", money(w.totals.pnlUsd, true), w.totals.pnlUsd >= 0 ? C.green : "#ff8a85"] as [string, string, string]] : [["Platforms", String(w.totals.platforms), "#fff"] as [string, string, string]]),
      ["Moves", num(w.totals.bets), "#fff"], ["Kinds of betting", String(w.totals.categories), "#fff"],
    ];
    if (mix[0]) stats.push(["Mostly", `${pl(mix[0])} ${CAT[mix[0].cat].short}`, CAT[mix[0].cat].color]);
    if (w.bestWin) stats.push(["Biggest win", money(w.bestWin.profitUsd, true), C.green]);
    if (pulls) stats.push(["Packs ripped", num(pulls), "#b7a6ff"]);
    if (w.busiestMonth != null) stats.push(["Busiest month", MONTHS_LONG[w.busiestMonth], "#fff"]);
    return (
      <>
        <In c={c} i={0}><Pill c={c}>{clip(`2026 · ${who}`, 40)}</Pill></In>
        <In c={c} i={1} style={col({ marginTop: 12 * c.s })}><Big c={c} size={56}>That's a</Big><Big c={c} size={56} color={C.green}>wrap.</Big></In>
        <In c={c} i={2} style={{ marginTop: 10 * c.s }}><Pill c={c} bg={C.green} size={12}>{w.personality.name}</Pill></In>
        <In c={c} i={3} style={F({ flexWrap: "wrap", gap: 8 * c.s, marginTop: 14 * c.s })}>
          {stats.slice(0, c.img ? 8 : 6).map(([k, v, color], i) => (
            <div key={k} style={col({ width: ((W0 - 8) / 2) * c.s, background: "rgba(255,255,255,.06)", border: `1px solid rgba(255,255,255,.12)`, borderRadius: 14 * c.s, padding: `${8 * c.s}px ${12 * c.s}px`, transform: `rotate(${[-1, 0.8, 0.5, -0.6, 1, -0.8, 0.4, -0.4][i]}deg)` })}>
              <Eyebrow c={c} style={{ fontSize: 9.5 * c.s }}>{k}</Eyebrow>
              <Txt c={c} size={fitTxt(v, 19, 130)} w={900} color={color} style={{ marginTop: 3 * c.s }}>{clip(v, 22)}</Txt>
            </div>
          ))}
        </In>
        <Spacer />
        {!c.img && x.actions ? x.actions : null}
      </>
    );
  } });

  S.push(cta(w, x.cta));
  return S;
}

function cta(w: AllWrap, node?: ReactNode): SlideDef {
  return { id: "divvy", title: "Try DivvyBet", bg: `radial-gradient(circle at 50% 18%, #3dffbf 0%, ${C.green} 26%, #00764f 58%, #02251b 100%)`, light: true, render: (c) => (
    <>
      <In c={c} i={0}><Pill c={c} bg={C.ink} fg="#fff">2027 starts here</Pill></In>
      <Spacer />
      <In c={c} i={1} from="pop" rot={-2} style={{ position: "relative", width: W0 * c.s, height: 290 * c.s }}>
        <TicketShape c={c} h={290} from="#ffffff" to="#d9fff0" />
        <div style={col({ position: "relative", width: W0 * c.s, height: 290 * c.s, padding: `${24 * c.s}px ${24 * c.s}px`, color: C.ink, justifyContent: "center" })}>
          <Eyebrow c={c} color="#02060e90">DivvyBet · Solana sportsbook</Eyebrow>
          <Big c={c} size={fitBig(w.pitch.headline, 50, W0 - 48, 3)} color={C.ink} style={{ marginTop: 8 * c.s }}>{w.pitch.headline}</Big>
          <Txt c={c} size={13} w={700} color="#02060eb0" style={{ marginTop: 10 * c.s }}>{w.pitch.line}</Txt>
          <div style={F({ marginTop: 12 * c.s, alignItems: "center", gap: 8 * c.s })}>
            <Pill c={c} bg={C.ink} fg="#fff" size={13}>divvy.bet →</Pill>
          </div>
        </div>
      </In>
      <Spacer />
      {!c.img && node ? node : null}
    </>
  ) };
}
