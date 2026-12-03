// All story slides, written once for both the live story (DOM + Motion) and the PNG cards (Satori). See kit.tsx for the rules.
import type { ReactNode } from "react";
import type { Wrap } from "@/lib/divvy";
import type { Derived, Bucket } from "@/lib/derive";
import { ANTHEMS, MONTHS_LONG } from "@/lib/derive";
import { fmt, pct, short, usd } from "@/lib/format";
import { C, F, col, In, Pill, Big, Txt, Eyebrow, fitBig, fitTxt, clip, Halftone, Checks, Rays, TicketShape, TornShape, Barcode, Tile, TileRow, Icon, IconTile, shade, W0, type Ctx } from "./kit";

export type Standing = { population: number; betsMoreThanPct: number | null; ranks: { id: string; title: string; award: string; rank: number | null; of: number }[]; badges: string[] };
export type SlideDef = { id: string; title: string; bg: string; light?: boolean; render: (c: Ctx) => ReactNode };

const Spacer = () => <div style={F({ flexGrow: 1 })} />;
const LILAC = "#b7a6ff";
const dateShort = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }); };
const roiTxt = (x: number | null) => (x == null ? "—" : `${x >= 0 ? "+" : "−"}${Math.abs(Math.round(x * 100))}%`);

export function buildSlides(w: Wrap, d: Derived, x: { standing?: Standing | null; actions?: ReactNode } = {}): SlideDef[] {
  const main = w.mainToken;
  const mt = w.tokens[0];
  const S: SlideDef[] = [];
  const hasSport = w.totalBets > 0;

  // ---------------- 1. title ----------------
  S.push({ id: "title", title: "Intro", bg: `radial-gradient(circle at 18% 12%, #00e49a 0%, #00a874 22%, #04402f 48%, ${C.ink} 78%)`, render: (c) => (
    <>
      <In c={c} i={0}><Pill c={c}>DivvyBet · 2026 Recap</Pill></In>
      <Spacer />
      <In c={c} i={1} from="pop" style={{ marginBottom: 22 * c.s }}><TileRow c={c} text="2026" size={74} kinds={["outline", "pill", "square", "ball"]} colors={["#fff", C.amber, C.green, C.red]} /></In>
      <In c={c} i={2} style={col()}>
        <Big c={c} size={70}>Your year</Big>
        <Big c={c} size={70} color={C.green}>on the slip.</Big>
      </In>
      <In c={c} i={3} style={{ marginTop: 16 * c.s }}><Txt c={c} size={15} w={500} color="#d6dbe4">{`Every DivvyBet ticket ${short(w.wallet)} played this year, settled and counted.`}</Txt></In>
      <In c={c} i={4} style={F({ marginTop: 18 * c.s, gap: 8 * c.s })}>
        <Pill c={c} bg="rgba(255,255,255,.12)" fg="#fff" size={11}>Tap to start</Pill>
        <Pill c={c} bg="rgba(255,255,255,.12)" fg="#fff" size={11}>Sound on</Pill>
      </In>
    </>
  ) });

  if (!hasSport && !w.hilo) {
    S.push({ id: "empty", title: "No slips", bg: `linear-gradient(170deg, #1a1f2e, ${C.ink})`, render: (c) => (
      <>
        <In c={c} i={0}><Pill c={c}>Hmm.</Pill></In>
        <Spacer />
        <In c={c} i={1} style={col()}><Big c={c} size={84}>No 2026</Big><Big c={c} size={84} color={C.amber}>slips yet.</Big></In>
        <In c={c} i={2} style={{ marginTop: 16 * c.s }}><Txt c={c} size={15} w={500} color="#c9cfda">{w.allTimeSlips > 0 ? `This wallet has ${w.allTimeSlips} DivvyBet slips from earlier years, but none on 2026 matches.` : "We couldn't find any DivvyBet sportsbook slips or Hi-Lo rounds for this wallet."}</Txt></In>
        <Spacer />
      </>
    ) });
    S.push(recap(w, d, x.actions));
    return S;
  }

  if (hasSport) {
    // ---------------- 2. one number ----------------
    S.push({ id: "number", title: "Slips played", bg: `linear-gradient(165deg, #3dffbf 0%, ${C.green} 35%, #00a874 70%, #04402f 100%)`, light: true, render: (c) => {
      const n = String(w.totalBets);
      const size = Math.min(110, Math.floor((W0 - 10 * n.length) / (n.length * 1.0)));
      return (
        <>
          <In c={c} i={0}><Pill c={c} bg={C.ink} fg="#fff">Your year in one number</Pill></In>
          <Spacer />
          <In c={c} i={1} from="pop"><TileRow c={c} text={n} size={size} kinds={["square", "ball", "pill", "square"]} colors={["#fff", C.amber, C.red, "#fff"]} gap={10} /></In>
          <In c={c} i={2} style={{ marginTop: 20 * c.s }}><Big c={c} size={58} color={C.ink}>slips played</Big></In>
          <In c={c} i={3} rot={-1.5} style={{ marginTop: 22 * c.s, position: "relative", width: W0 * c.s, height: 96 * c.s }}>
            <TicketShape c={c} h={96} from="#ffffff" to="#e9fff6" rays={false} />
            <div style={col({ position: "relative", padding: `${18 * c.s}px ${24 * c.s}px`, gap: 6 * c.s, color: C.ink })}>
              {mt ? <Txt c={c} size={15} w={900}>{`${fmt(mt.staked + mt.openStake, main)} ${main} on the line`}</Txt> : null}
              <Txt c={c} size={13} w={700} color="#02060ea0">{w.busiestMonth ? `${w.busiestMonth.month} was your busiest month: ${w.busiestMonth.bets} slips.` : `${w.open} still open.`}</Txt>
              {w.tokens.length > 1 ? <Txt c={c} size={12} w={500} color="#02060e90">{clip(`Plus ${w.tokens.slice(1).map((t) => `${fmt(t.staked + t.openStake, t.token)} ${t.token}`).join(", ")}`, 46)}</Txt> : null}
            </div>
          </In>
        </>
      );
    } });

    // ---------------- 3. record ----------------
    const settledN = w.record.wins + w.record.losses + w.record.pushes + w.record.halfWins + w.record.halfLosses;
    if (settledN > 0) {
      S.push({ id: "record", title: "The record", bg: `linear-gradient(170deg, #12203a 0%, ${C.ink} 70%)`, render: (c) => {
        const r = w.record;
        const cards: [string, number, string, string, number][] = [["Wins", r.wins, C.green, C.ink, -3], ["Losses", r.losses, C.red, "#fff", 2], ["Pushes", r.pushes, "#ffffff", C.ink, -1.5]];
        return (
          <>
            <In c={c} i={0}><Pill c={c}>The record</Pill></In>
            <In c={c} i={1} style={{ marginTop: 14 * c.s }}><Big c={c} size={fitBig(`${r.wins}–${r.losses}${r.pushes ? `–${r.pushes}` : ""}`, 64)}>{`You went ${r.wins}–${r.losses}${r.pushes ? `–${r.pushes}` : ""}`}</Big></In>
            <Spacer />
            <div style={F({ gap: 10 * c.s, alignItems: "flex-end" })}>
              {cards.map(([k, v, bg, fg, rot], i) => (
                <In key={k} c={c} i={2 + i} from="drop" rot={rot} style={col({ flex: 1, height: (150 - i * 14) * c.s, borderRadius: 18 * c.s, background: `linear-gradient(160deg, ${shade(bg, 0.3)}, ${bg})`, color: fg, padding: 12 * c.s, position: "relative", overflow: "hidden", boxShadow: `0 ${5 * c.s}px 0 ${shade(bg, -0.45)}` })}>
                  <Halftone c={c} color={fg === "#fff" ? "rgba(255,255,255,.18)" : "rgba(2,6,14,.12)"} />
                  <Eyebrow c={c} color={fg === "#fff" ? "#ffffffcc" : "#02060eaa"}>{k}</Eyebrow>
                  <Spacer />
                  <Big c={c} size={fitBig(String(v), 64, 80)} color={fg}>{String(v)}</Big>
                </In>
              ))}
            </div>
            {w.winRate != null ? (
              <In c={c} i={5} style={col({ marginTop: 22 * c.s, gap: 8 * c.s })}>
                <div style={F({ justifyContent: "space-between", alignItems: "flex-end" })}><Eyebrow c={c}>Win rate</Eyebrow><Big c={c} size={54} color={w.winRate >= 0.5 ? C.green : "#fff"}>{pct(w.winRate)}</Big></div>
                <div style={F({ height: 12 * c.s, borderRadius: 99, background: "rgba(255,255,255,.12)", overflow: "hidden" })}><div style={F({ width: pct(w.winRate), background: `linear-gradient(90deg, ${C.green}, #7dffd0)`, borderRadius: 99 })} /></div>
                <Txt c={c} size={11} w={500} color="#9aa3b2">{`Full wins vs full losses.${r.halfWins + r.halfLosses ? ` ${r.halfWins} half-wins, ${r.halfLosses} half-losses on Asian lines.` : ""}${w.open ? ` ${w.open} still open.` : ""}`}</Txt>
              </In>
            ) : null}
          </>
        );
      } });

      // ---------------- 4. P&L ----------------
      if (mt && mt.settled > 0) {
        const up = mt.pnl >= 0;
        S.push({ id: "pnl", title: "Profit & loss", bg: up ? `linear-gradient(170deg, #0a7a5c 0%, ${C.deep} 45%, ${C.ink} 100%)` : `linear-gradient(170deg, ${C.red} 0%, #b8344a 40%, #3a0d1a 80%, ${C.ink} 100%)`, render: (c) => {
          const big = fmt(mt.pnl, main, { sign: true });
          return (
            <>
              <In c={c} i={0}><Pill c={c}>{`Profit & loss · ${main}`}</Pill></In>
              <In c={c} i={1} style={{ marginTop: 14 * c.s }}><Big c={c} size={46}>{up ? "You beat the house." : "The house took this round."}</Big></In>
              <Spacer />
              <In c={c} i={2} from="pop" rot={-2} style={col({ position: "relative", background: "#fff", color: C.ink, borderRadius: 20 * c.s, padding: `${18 * c.s}px ${20 * c.s}px`, overflow: "hidden", boxShadow: `0 ${6 * c.s}px 0 rgba(2,6,14,.35), 0 ${18 * c.s}px ${40 * c.s}px rgba(2,6,14,.4)` })}>
                <Halftone c={c} color={up ? "rgba(0,228,154,.22)" : "rgba(240,91,85,.2)"} gap={8} r={2} />
                <div style={F({ justifyContent: "space-between", position: "relative" })}><Eyebrow c={c} color="#02060e99">{`Settled · ${mt.settled} slips`}</Eyebrow><Eyebrow c={c} color="#02060e99">2026</Eyebrow></div>
                <Big c={c} size={fitBig(big, 108, 270)} color={up ? "#00a874" : C.red} style={{ marginTop: 10 * c.s, position: "relative" }}>{big}</Big>
                <Big c={c} size={30} color={C.ink} style={{ marginTop: 4 * c.s }}>{main ?? ""}</Big>
                <div style={F({ borderTop: `${2 * c.s}px dashed rgba(2,6,14,.25)`, margin: `${14 * c.s}px 0 ${12 * c.s}px` })} />
                <div style={F({ justifyContent: "space-between", position: "relative" })}>
                  {[["Staked", fmt(mt.staked, main)], ["Paid back", fmt(mt.returned, main)], ["ROI", mt.staked ? roiTxt(mt.pnl / mt.staked) : "—"]].map(([k, v]) => (
                    <div key={k} style={col({ gap: 2 * c.s })}><Eyebrow c={c} color="#02060e88">{k}</Eyebrow><Txt c={c} size={18} w={900}>{v}</Txt></div>
                  ))}
                </div>
              </In>
              {w.usdToday ? <In c={c} i={3} style={{ marginTop: 16 * c.s }}><Txt c={c} size={12} w={500} color="#ffffffc0">{`Everything${w.hilo ? " incl. Hi-Lo" : ""}${w.tokens.length > 1 ? " and other pools" : ""} ≈ ${usd(w.usdToday.pnl)} at today's DivvyBet token prices (not the price on the day you bet).`}</Txt></In> : null}
            </>
          );
        } });
      }
    }

    // ---------------- 5. rhythm (tickets) ----------------
    if (d.rhythm) {
      const R = d.rhythm;
      const icon: Record<Bucket, "sun" | "half" | "moon"> = { MORNING: "sun", AFTERNOON: "half", NIGHT: "moon" };
      const tix: { label: string; b: Bucket; line: string; from: string; to: string }[] = [];
      const total = (["MORNING", "AFTERNOON", "NIGHT"] as Bucket[]).reduce((a, k) => a + R.buckets[k].slips, 0);
      tix.push({ label: "Most active", b: R.busiest, line: `${R.buckets[R.busiest].slips} of your ${total} slips kicked off in the ${R.busiest.toLowerCase()}.`, from: "#e6fff6", to: "#5cf2c0" });
      if (R.sharpest) { const k = R.buckets[R.sharpest]; tix.push({ label: "Sharpest", b: R.sharpest, line: `${pct(k.wins / k.decided)} of your settled ${R.sharpest.toLowerCase()} calls won.`, from: "#fff4d6", to: "#ffc25c" }); }
      if (R.boldest && main) { const k = R.buckets[R.boldest]; tix.push({ label: "Boldest", b: R.boldest, line: `Average stake ${fmt(k.stakeSum / k.stakeN, main)} ${main}, your biggest bets.`, from: "#f1edff", to: LILAC }); }
      S.push({ id: "rhythm", title: "Betting rhythm", bg: `linear-gradient(170deg, ${C.red} 0%, #ff6f6a 38%, #ff9a5c 72%, ${C.amber} 100%)`, render: (c) => (
        <>
          <In c={c} i={0} style={{ alignSelf: "center" }}><Pill c={c} size={16} style={{ padding: `${8 * c.s}px ${18 * c.s}px` }}>Your betting rhythm</Pill></In>
          <In c={c} i={1} style={{ alignSelf: "center", marginTop: 8 * c.s }}><Txt c={c} size={11} w={700} color="#ffffffd8">{`By kickoff time, in ${R.tzLabel}`}</Txt></In>
          <Spacer />
          <div style={col({ gap: 12 * c.s })}>
            {tix.map((t, i) => (
              <In key={t.label} c={c} i={2 + i} from={i % 2 ? "right" : "left"} rot={i === 1 ? 1.2 : -1} style={{ position: "relative", width: W0 * c.s, height: 116 * c.s, filter: c.img ? undefined : "drop-shadow(0 6px 10px rgba(2,6,14,.18))" }}>
                <TicketShape c={c} h={116} from={t.from} to={t.to} notchY={0.62} />
                <div style={F({ position: "relative", width: W0 * c.s, height: 116 * c.s, padding: `${18 * c.s}px ${22 * c.s}px`, alignItems: "center", gap: 12 * c.s, color: C.ink })}>
                  <div style={col({ flex: 1, gap: 6 * c.s })}>
                    <Txt c={c} size={14} w={900}>{t.label}</Txt>
                    <Pill c={c} size={18} style={{ padding: `${4 * c.s}px ${14 * c.s}px`, fontFamily: "Shoulders", letterSpacing: 1.5 * c.s }}>{t.b}</Pill>
                    <Txt c={c} size={12} w={700} color="#02060ec0">{t.line}</Txt>
                  </div>
                  <div style={F({ width: 50 * c.s, height: 50 * c.s, borderRadius: 99, background: "rgba(255,255,255,.6)", alignItems: "center", justifyContent: "center", border: `${1.5 * c.s}px solid rgba(2,6,14,.2)` })}><Icon c={c} name={icon[t.b]} size={30} /></div>
                </div>
              </In>
            ))}
          </div>
          <Spacer />
          <In c={c} i={6}><Txt c={c} size={10} w={500} color="#02060eb0">By kickoff time. Morning 5:00–11:59 · Afternoon 12:00–17:59 · Night 18:00–4:59.</Txt></In>
        </>
      ) });
    }

    // ---------------- 6. calendar ----------------
    if (d.calendar && main) {
      const cal = d.calendar;
      const others = cal.months.filter((m) => m.i !== cal.best.i).sort((a, b) => b.slips - a.slips).slice(0, 5).sort((a, b) => a.i - b.i);
      const tabColors = [C.amber, LILAC, "#7dffd0", "#ff8f8a", "#ffffff"];
      const bm = cal.best;
      const bw = bm.best;
      S.push({ id: "calendar", title: "Your eras", bg: `linear-gradient(175deg, #13284a 0%, #0a1426 45%, ${C.ink} 100%)`, render: (c) => (
        <>
          <In c={c} i={0}><Pill c={c} size={14}>Your 2026 eras</Pill></In>
          <Spacer />
          <In c={c} i={1} from="drop" style={col({ position: "relative", width: W0 * c.s, height: 112 * c.s, borderRadius: `${18 * c.s}px ${18 * c.s}px ${6 * c.s}px ${6 * c.s}px`, background: `linear-gradient(170deg, #3dffbf, ${C.green} 50%, #00a874)`, boxShadow: `0 ${5 * c.s}px 0 #04402f`, alignItems: "center", justifyContent: "center", overflow: "visible" })}>
            <Halftone c={c} color="rgba(2,6,14,.10)" gap={6} r={1.2} />
            <div style={F({ position: "absolute", top: -9 * c.s, left: 18 * c.s, right: 18 * c.s, justifyContent: "space-between" })}>
              {Array.from({ length: 11 }, (_, k) => <div key={k} style={F({ width: 7 * c.s, height: 22 * c.s, borderRadius: 4 * c.s, background: `linear-gradient(90deg, #6b7280, #e5e7eb 50%, #6b7280)`, boxShadow: `0 ${2 * c.s}px 0 rgba(2,6,14,.4)` })} />)}
            </div>
            <Big c={c} size={92} color="#fff" style={{ textShadow: `0 ${4 * c.s}px 0 #04402f`, marginTop: 10 * c.s, letterSpacing: 2 * c.s }}>2026</Big>
          </In>
          <div style={col({ marginTop: 6 * c.s })}>
            {others.map((m, k) => (
              <In key={m.i} c={c} i={2 + k} from="drop" style={F({ height: 30 * c.s, marginTop: (k ? -2 : 0) * c.s, background: tabColors[k % tabColors.length], borderRadius: `${4 * c.s}px ${14 * c.s}px ${4 * c.s}px ${4 * c.s}px`, alignItems: "center", padding: `0 ${12 * c.s}px`, justifyContent: "space-between", color: C.ink, boxShadow: `0 ${3 * c.s}px 0 rgba(2,6,14,.35)`, position: "relative" })}>
                <Big c={c} size={20} color={C.ink}>{m.name}</Big>
                <Txt c={c} size={11} w={900}>{`${m.slips} slips · ${fmt(m.pnl, main, { sign: true })} ${main}`}</Txt>
              </In>
            ))}
          </div>
          <In c={c} i={2 + others.length} from="pop" rot={-1} style={col({ marginTop: 8 * c.s, background: "#fff", color: C.ink, borderRadius: `${6 * c.s}px ${6 * c.s}px ${18 * c.s}px ${18 * c.s}px`, padding: `${14 * c.s}px ${18 * c.s}px`, position: "relative", overflow: "hidden", boxShadow: `0 ${6 * c.s}px 0 rgba(2,6,14,.4)` })}>
            <div style={F({ position: "absolute", right: 0, top: 0, width: 26 * c.s, height: 26 * c.s, background: `linear-gradient(225deg, ${C.ink} 50%, #d9d4c7 50%)` })} />
            <Eyebrow c={c} color="#02060e90">Your best month</Eyebrow>
            <div style={F({ alignItems: "flex-end", justifyContent: "space-between", marginTop: 4 * c.s })}>
              <Big c={c} size={fitBig(MONTHS_LONG[bm.i], 50, 190)} color={C.ink}>{MONTHS_LONG[bm.i]}</Big>
              <Big c={c} size={34} color={bm.pnl >= 0 ? "#00a874" : C.red}>{fmt(bm.pnl, main, { sign: true })}</Big>
            </div>
            <Txt c={c} size={12} w={700} color="#02060ea0" style={{ marginTop: 6 * c.s }}>{`${bm.slips} slips · ${main} settled P&L`}</Txt>
            {bw ? (
              <div style={F({ marginTop: 10 * c.s, background: "#f4f1ea", borderRadius: 12 * c.s, padding: `${8 * c.s}px ${10 * c.s}px`, alignItems: "center", gap: 10 * c.s })}>
                <Icon c={c} name="star" size={22} color={C.amber} />
                <div style={col({ flex: 1 })}><Txt c={c} size={12} w={900}>{clip(bw.m, 30)}</Txt><Txt c={c} size={10} w={500} color="#02060e90">{`Best win · odds ${bw.odds.toFixed(2)}`}</Txt></div>
                <Txt c={c} size={15} w={900} color="#00a874">{`${fmt(bw.net - bw.st, main, { sign: true })}`}</Txt>
              </div>
            ) : null}
          </In>
          <Spacer />
        </>
      ) });
    }

    // ---------------- 7. top 3 wins (torn slips) ----------------
    if (d.topWins.length && main) {
      S.push({ id: "topwins", title: "Top 3 wins", bg: `linear-gradient(165deg, #ffd27a 0%, ${C.amber} 40%, #ff8a3d 100%)`, light: true, render: (c) => (
        <>
          <In c={c} i={0}><Pill c={c} bg={C.ink} fg="#fff">The ones that hit</Pill></In>
          <In c={c} i={1} style={{ marginTop: 10 * c.s }}><Big c={c} size={54} color={C.ink}>{d.topWins.length > 1 ? `Your top ${d.topWins.length} wins` : "Your biggest win"}</Big></In>
          <Spacer />
          <div style={col({ gap: 10 * c.s })}>
            {d.topWins.map((t, i) => {
              const h = 122;
              return (
                <In key={t.sig} c={c} i={2 + i} from="drop" rot={[-2, 1.6, -0.8][i]} style={{ position: "relative", width: W0 * c.s, height: h * c.s, filter: c.img ? undefined : "drop-shadow(0 6px 8px rgba(2,6,14,.22))" }}>
                  <TornShape c={c} h={h} fill={i === 0 ? "#ffffff" : "#fffaf0"} />
                  <div style={col({ position: "relative", width: W0 * c.s, height: h * c.s, padding: `${14 * c.s}px ${16 * c.s}px ${12 * c.s}px`, color: C.ink })}>
                    <div style={F({ alignItems: "center", gap: 10 * c.s })}>
                      <Tile c={c} ch={String(i + 1)} size={34} kind={i === 0 ? "ball" : "square"} color={[C.green, C.amber, LILAC][i]} />
                      <div style={col({ flex: 1 })}>
                        <Txt c={c} size={fitTxt(clip(t.m, 32), 15, 190)} w={900}>{clip(t.m, 32)}</Txt>
                        <Txt c={c} size={10} w={700} color="#02060e90">{clip(t.legs ? (t.ln ?? []).join(" · ") : `${t.lg ?? t.sp ?? ""}${t.sc ? ` · FT ${t.sc}` : ""} · ${dateShort(t.e)}`, 44)}</Txt>
                      </div>
                    </div>
                    <div style={F({ marginTop: 8 * c.s, borderTop: `${1.5 * c.s}px dashed rgba(2,6,14,.25)` })} />
                    <div style={F({ marginTop: 8 * c.s, alignItems: "flex-end", justifyContent: "space-between" })}>
                      <div style={col({ gap: 4 * c.s })}>
                        <Txt c={c} size={11} w={700} color="#02060eb0">{`Stake ${fmt(t.st, main)} · Odds ${t.odds.toFixed(2)}`}</Txt>
                        <Barcode c={c} seed={t.sig} w={118} h={16} />
                      </div>
                      <div style={col({ alignItems: "flex-end" })}>
                        <Big c={c} size={fitBig(fmt(t.profit, main, { sign: true }), 40, 120)} color="#00a874">{fmt(t.profit, main, { sign: true })}</Big>
                        <Eyebrow c={c} color="#02060e80" style={{ marginTop: 2 * c.s }}>{`${main} profit`}</Eyebrow>
                      </div>
                    </div>
                  </div>
                </In>
              );
            })}
          </div>
          <Spacer />
        </>
      ) });
    }

    // ---------------- 8. season trophies ----------------
    if (d.trophies && main) {
      const T = d.trophies;
      const cards: { label: string; value: string; sub: string; icon: "trophy" | "star" | "badge"; bg: string; tex: "half" | "check" }[] = [];
      if (T.bestLeague) cards.push({ label: T.bestLeague.kind === "profit" ? "Best league" : "Home league", value: T.bestLeague.name, sub: T.bestLeague.kind === "profit" ? `${fmt(T.bestLeague.pnl, main, { sign: true })} ${main} · ${T.bestLeague.wins} wins in ${T.bestLeague.slips} singles` : `${T.bestLeague.slips} picks, more than any other league`, icon: "trophy", bg: C.red, tex: "half" });
      if (T.fan) cards.push({ label: "Most-backed team", value: T.fan.name, sub: `${T.fan.count} picks${T.fanRecord && T.fanRecord.w + T.fanRecord.l ? ` · ${T.fanRecord.w}W–${T.fanRecord.l}L on singles` : ""}`, icon: "star", bg: C.amber, tex: "check" });
      if (T.betType) cards.push({ label: "Best bet type", value: T.betType.winner, sub: T.betType.parlays ? `ROI singles ${roiTxt(T.betType.singleRoi)} · parlays ${roiTxt(T.betType.parlayRoi)}` : `All ${T.betType.singles} settled slips were singles · ROI ${roiTxt(T.betType.singleRoi)}`, icon: "badge", bg: C.green, tex: "half" });
      S.push({ id: "trophies", title: "Season trophies", bg: `linear-gradient(175deg, #fffaf0 0%, ${C.paper} 60%, #e8e1d2 100%)`, light: true, render: (c) => (
        <>
          <div style={F({ justifyContent: "space-between", alignItems: "center" })}>
            <In c={c} i={0}><Pill c={c} bg={C.ink} fg="#fff">Season trophies</Pill></In>
            <In c={c} i={1} from="pop"><TileRow c={c} text="2026" size={34} gap={4} kinds={["square", "ball", "pill", "square"]} colors={[C.red, C.green, C.amber, LILAC]} /></In>
          </div>
          <Spacer />
          <div style={col({ gap: 14 * c.s })}>
            {cards.map((k, i) => (
              <In key={k.label} c={c} i={2 + i} from={i % 2 ? "right" : "left"} rot={[-1.5, 1, -0.6][i]} style={F({ position: "relative", height: 122 * c.s, borderRadius: 20 * c.s, background: `linear-gradient(150deg, ${shade(k.bg, 0.25)}, ${k.bg} 60%, ${shade(k.bg, -0.12)})`, overflow: "hidden", alignItems: "center", padding: `${14 * c.s}px ${14 * c.s}px`, gap: 12 * c.s, boxShadow: `0 ${5 * c.s}px 0 ${shade(k.bg, -0.45)}` })}>
                {k.tex === "half" ? <Halftone c={c} color={k.bg === C.red ? "rgba(255,255,255,.2)" : "rgba(2,6,14,.12)"} gap={7} /> : <Checks c={c} color="rgba(2,6,14,.08)" size={9} />}
                <IconTile c={c} name={k.icon} color={k.bg === C.amber ? "#fff3d6" : k.bg === C.red ? "#ffd4d2" : "#d7fff1"} size={54} />
                <div style={col({ flex: 1, position: "relative", gap: 3 * c.s, color: k.bg === C.red ? "#fff" : C.ink })}>
                  <Eyebrow c={c} color={k.bg === C.red ? "#ffffffd8" : "#02060ea8"}>{k.label}</Eyebrow>
                  <Big c={c} size={fitBig(clip(k.value, 22), 34, 170, 2)} color={k.bg === C.red ? "#fff" : C.ink}>{clip(k.value, 22)}</Big>
                  <Txt c={c} size={10.5} w={700} color={k.bg === C.red ? "#ffffffd0" : "#02060eb8"}>{k.sub}</Txt>
                </div>
                <div style={F({ position: "relative", background: "#fff", padding: `${4 * c.s}px ${3 * c.s}px`, borderRadius: 4 * c.s })}><Barcode c={c} seed={k.value + w.wallet} w={80} h={16} vertical /></div>
              </In>
            ))}
          </div>
          <Spacer />
        </>
      ) });
    }

    // ---------------- 9. how you played ----------------
    if (w.parlays.count > 0 || w.streaks.longestWin >= 2) {
      S.push({ id: "style", title: "How you played", bg: `radial-gradient(circle at 80% 10%, #1d3b66 0%, #0a1426 40%, ${C.ink} 80%)`, render: (c) => (
        <>
          <In c={c} i={0}><Pill c={c}>How you played</Pill></In>
          <Spacer />
          <div style={F({ alignItems: "flex-end", gap: 14 * c.s })}>
            <In c={c} i={1} from="pop"><TileRow c={c} text={String(w.streaks.longestWin)} size={104} kinds={["ball", "square"]} colors={[C.green, C.amber]} /></In>
            <In c={c} i={2} style={col({ paddingBottom: 8 * c.s })}><Big c={c} size={42}>wins</Big><Big c={c} size={42} color={C.green}>in a row</Big></In>
          </div>
          <In c={c} i={3} style={{ marginTop: 14 * c.s }}><Txt c={c} size={14} w={500} color="#c9cfda">{`Your longest heater of the year${w.streaks.longestLoss ? `. Longest cold run: ${w.streaks.longestLoss}` : ""}.`}</Txt></In>
          <Spacer />
          <In c={c} i={4} rot={-1} style={{ position: "relative", width: W0 * c.s, height: 150 * c.s }}>
            <TicketShape c={c} h={150} from="#fff4d6" to={C.amber} notchY={0.36} />
            <div style={col({ position: "relative", width: W0 * c.s, height: 150 * c.s, padding: `${18 * c.s}px ${22 * c.s}px`, color: C.ink, gap: 10 * c.s })}>
              <div style={F({ justifyContent: "space-between" })}><Eyebrow c={c} color="#02060eb0">Singles vs parlays</Eyebrow><Eyebrow c={c} color={C.ink}>{`${pct(w.parlays.share)} parlays`}</Eyebrow></div>
              {w.parlays.count === 0 ? <Txt c={c} size={16} w={900} style={{ marginTop: 14 * c.s }}>{`All ${w.parlays.singles} slips were singles. No parlay temptation.`}</Txt> : (
                <div style={F({ height: 46 * c.s, borderRadius: 10 * c.s, overflow: "hidden", marginTop: 12 * c.s, border: `${2 * c.s}px solid ${C.ink}` })}>
                  <div style={F({ flexGrow: Math.max(w.parlays.singles, 1), flexBasis: 0, minWidth: 40 * c.s, background: "#fff", alignItems: "center", paddingLeft: 10 * c.s, fontWeight: 900, fontSize: 16 * c.s })}>{String(w.parlays.singles)}</div>
                  <div style={F({ flexGrow: Math.max(w.parlays.count, 1), flexBasis: 0, minWidth: 40 * c.s, background: C.ink, color: C.amber, alignItems: "center", justifyContent: "flex-end", paddingRight: 10 * c.s, fontWeight: 900, fontSize: 16 * c.s })}>{String(w.parlays.count)}</div>
                </div>
              )}
              {w.parlays.maxLegs > 0 ? <Txt c={c} size={12} w={700} color="#02060eb0" style={{ marginTop: 6 * c.s }}>{`Biggest parlay: ${w.parlays.maxLegs} legs.`}</Txt> : null}
            </div>
          </In>
        </>
      ) });
    }

    // ---------------- 10. what if ----------------
    if (d.whatIf && main) {
      const q = d.whatIf; const better = q.withoutParlays > q.actual;
      S.push({ id: "whatif", title: "What if", bg: `linear-gradient(165deg, #2a1d63 0%, #150f36 50%, ${C.ink} 100%)`, render: (c) => (
        <>
          <In c={c} i={0}><Pill c={c} bg={C.amber}>What if…</Pill></In>
          <In c={c} i={1} style={col({ marginTop: 14 * c.s })}><Big c={c} size={52}>you'd skipped</Big><Big c={c} size={52} color={C.amber}>every parlay?</Big></In>
          <Spacer />
          {[["What happened", q.actual, "#ffffff", -2], ["Singles only", q.withoutParlays, better ? "#e6fff6" : "#ffe9e8", 1.5]].map(([k, v, bg, rot], i) => (
            <In key={String(k)} c={c} i={2 + i} from="drop" rot={rot as number} style={{ position: "relative", width: W0 * c.s, height: 100 * c.s, marginTop: (i ? 10 : 0) * c.s }}>
              <TornShape c={c} h={100} fill={bg as string} />
              <div style={F({ position: "relative", width: W0 * c.s, height: 100 * c.s, padding: `0 ${20 * c.s}px`, alignItems: "center", justifyContent: "space-between", color: C.ink })}>
                <div style={col({ gap: 4 * c.s })}><Eyebrow c={c} color="#02060e99">{String(k)}</Eyebrow><Txt c={c} size={12} w={700} color="#02060eb0">{i ? `${q.singles} settled singles` : `all settled ${main} slips`}</Txt></div>
                <Big c={c} size={fitBig(fmt(v as number, main, { sign: true }), 52, 150)} color={(v as number) >= 0 ? "#00a874" : C.red}>{fmt(v as number, main, { sign: true })}</Big>
              </div>
            </In>
          ))}
          <In c={c} i={4} style={{ marginTop: 18 * c.s }}><Txt c={c} size={17} w={900}>{better ? `Parlays cost you ${fmt(Math.abs(q.parlayPnl), main)} ${main} this year.` : `Parlays made you ${fmt(q.parlayPnl, main)} ${main}. Keep the faith.`}</Txt></In>
          <In c={c} i={5} style={{ marginTop: 6 * c.s }}><Txt c={c} size={11} w={500} color="#b9b3d9">{`${q.parlays} settled parlays in ${main}. Same settled slips as your P&L, just without the parlays.`}</Txt></In>
          <Spacer />
        </>
      ) });
    }
  }

  // ---------------- 11. Hi-Lo ----------------
  if (w.hilo) {
    const h = w.hilo;
    S.push({ id: "hilo", title: "Hi-Lo", bg: `linear-gradient(170deg, #1b2a52 0%, #0b0f1d 60%, ${C.ink} 100%)`, render: (c) => (
      <>
        <In c={c} i={0}><Pill c={c}>Divvy Hi-Lo</Pill></In>
        <Spacer />
        <div style={F({ alignItems: "flex-end", gap: 12 * c.s })}>
          <In c={c} i={1} from="pop"><TileRow c={c} text={String(h.rounds)} size={Math.min(92, Math.floor(220 / String(h.rounds).length))} kinds={["square", "ball", "pill"]} colors={[C.green, C.red, C.amber]} /></In>
          <In c={c} i={2} style={{ paddingBottom: 6 * c.s }}><Big c={c} size={40}>rounds</Big></In>
        </div>
        <In c={c} i={3} style={{ marginTop: 14 * c.s }}><Txt c={c} size={16} w={700}>{`Mostly on ${h.favMarket ?? "price"}, calling ${h.ups >= h.downs ? "UP" : "DOWN"} ${Math.max(h.ups, h.downs)} times out of ${h.ups + h.downs}.`}</Txt></In>
        <div style={F({ gap: 10 * c.s, marginTop: 18 * c.s })}>
          {([["▲ Up", h.ups, C.green, -2], ["▼ Down", h.downs, C.red, 2]] as const).map(([k, v, col_, rot], i) => (
            <In key={k} c={c} i={4 + i} from="drop" rot={rot} style={col({ flex: 1, borderRadius: 16 * c.s, padding: 14 * c.s, background: col_, color: col_ === C.red ? "#fff" : C.ink, boxShadow: `0 ${4 * c.s}px 0 ${shade(col_, -0.45)}`, position: "relative", overflow: "hidden" })}>
              <Halftone c={c} color="rgba(255,255,255,.2)" />
              <Txt c={c} size={14} w={900}>{k}</Txt><Big c={c} size={56} color={col_ === C.red ? "#fff" : C.ink} style={{ marginTop: 6 * c.s }}>{String(v)}</Big>
            </In>
          ))}
        </div>
        <In c={c} i={6} style={col({ marginTop: 16 * c.s })}>
          {h.tokens.map((t) => (
            <div key={t.symbol} style={F({ justifyContent: "space-between", alignItems: "center", borderTop: `1px solid rgba(255,255,255,.12)`, padding: `${10 * c.s}px 0` })}>
              <Txt c={c} size={13} w={700}>{`${t.symbol} · ${t.wins}/${t.rounds} rounds won`}</Txt>
              <Big c={c} size={28} color={t.net >= 0 ? C.green : C.red}>{fmt(t.net, t.symbol, { sign: true })}</Big>
            </div>
          ))}
          <Txt c={c} size={10} w={500} color="#9aa3b2">{`${h.capped ? "Based on your latest 100 rounds. " : ""}${h.refunded ? `${h.refunded} refunded round${h.refunded > 1 ? "s" : ""} not counted.` : ""}`}</Txt>
        </In>
        <Spacer />
      </>
    ) });
  }

  // ---------------- 12. leaderboard standing ----------------
  const st = x.standing;
  if (st && st.betsMoreThanPct != null && st.population >= 5 && hasSport) {
    const p = Math.round(st.betsMoreThanPct * 100);
    S.push({ id: "rank", title: "Where you rank", bg: `radial-gradient(circle at 50% 30%, #3dffbf 0%, ${C.green} 30%, #00a874 65%, #04402f 100%)`, light: true, render: (c) => (
      <>
        <In c={c} i={0}><Pill c={c} bg={C.ink} fg="#fff">Wrapped leaderboard</Pill></In>
        <Spacer />
        <In c={c} i={1}><Txt c={c} size={20} w={900} color={C.ink}>You placed more bets than</Txt></In>
        <In c={c} i={2} from="pop" style={{ marginTop: 12 * c.s }}><TileRow c={c} text={`${p}%`} size={96} kinds={["square", "ball", "pill", "outline"]} colors={["#fff", C.amber, C.red, "#fff"]} /></In>
        <In c={c} i={3} style={{ marginTop: 14 * c.s }}><Txt c={c} size={16} w={900} color={C.ink}>{`of the other ${st.population - 1} wallets on the DivvyBet Wrapped leaderboard.`}</Txt></In>
        <In c={c} i={4} style={F({ flexWrap: "wrap", gap: 8 * c.s, marginTop: 16 * c.s })}>
          {st.ranks.filter((r) => r.rank).map((r) => <Pill key={r.id} c={c} bg={r.rank === 1 ? C.amber : "#fff"} size={11}>{`#${r.rank} ${r.title}`}</Pill>)}
        </In>
        {st.badges.length ? (
          <In c={c} i={5} from="pop" rot={-3} style={F({ marginTop: 16 * c.s, alignSelf: "flex-start", alignItems: "center", gap: 10 * c.s, background: C.ink, color: C.amber, borderRadius: 16 * c.s, padding: `${10 * c.s}px ${14 * c.s}px`, boxShadow: `0 ${4 * c.s}px 0 rgba(2,6,14,.4)` })}>
            <Icon c={c} name="crown" size={26} color={C.amber} /><Txt c={c} size={15} w={900}>{`Award${st.badges.length > 1 ? "s" : ""}: ${st.badges.join(" · ")}`}</Txt>
          </In>
        ) : null}
        <Spacer />
        <In c={c} i={6}><Txt c={c} size={10} w={500} color="#02060eb0">Not every DivvyBet bettor: their public API can't list all wallets. The board holds everyone who has opened a wrap plus the top 50 of DivvyBet's public Season 2 points leaderboard.</Txt></In>
      </>
    ) });
  }

  // ---------------- 13. archetype + anthem ----------------
  const an = ANTHEMS[w.archetype.id] ?? ANTHEMS.rookie;
  S.push({ id: "archetype", title: "Betting type", bg: `linear-gradient(175deg, #fffaf0 0%, ${C.paper} 55%, #e6dfcf 100%)`, light: true, render: (c) => (
    <>
      <In c={c} i={0}><Pill c={c} bg={C.ink} fg="#fff">Your 2026 betting type</Pill></In>
      <Spacer />
      <In c={c} i={1} from="pop" rot={-2} style={col({ background: C.ink, color: "#fff", borderRadius: 22 * c.s, padding: `${22 * c.s}px ${20 * c.s}px`, position: "relative", overflow: "hidden", boxShadow: `0 ${6 * c.s}px 0 #00a874` })}>
        <Rays c={c} color="rgba(0,228,154,.07)" cx={90} cy={0} />
        <Pill c={c} bg={C.green} size={11}>Certified</Pill>
        <Big c={c} size={fitBig(w.archetype.name, 84, 280)} color={C.green} style={{ marginTop: 14 * c.s }}>{w.archetype.name}</Big>
        <Txt c={c} size={18} w={900} style={{ marginTop: 12 * c.s }}>{w.archetype.line}</Txt>
        <Txt c={c} size={11} w={500} color="#8f97a6" style={{ marginTop: 8 * c.s }}>{`Why: ${w.archetype.why}.`}</Txt>
      </In>
      <In c={c} i={2} from="drop" rot={2} style={F({ marginTop: 18 * c.s, background: `linear-gradient(150deg, #ffe2a8, ${C.amber})`, borderRadius: 18 * c.s, padding: `${14 * c.s}px ${16 * c.s}px`, alignItems: "center", gap: 14 * c.s, position: "relative", overflow: "hidden", color: C.ink, boxShadow: `0 ${5 * c.s}px 0 #b97a1c` })}>
        <Checks c={c} color="rgba(2,6,14,.06)" size={8} />
        <div style={F({ width: 58 * c.s, height: 58 * c.s, borderRadius: 99, background: `radial-gradient(circle, ${C.amber} 0%, ${C.amber} 18%, ${C.ink} 19%, #1a1f2e 60%, ${C.ink} 100%)`, flexShrink: 0, boxShadow: `0 ${3 * c.s}px 0 rgba(2,6,14,.35)` })} />
        <div style={col({ flex: 1, gap: 2 * c.s, position: "relative" })}>
          <Eyebrow c={c} color="#02060eb0">{`Your anthem · ${an.bpm} BPM`}</Eyebrow>
          <Big c={c} size={fitBig(an.title, 30, 200)} color={C.ink}>{an.title}</Big>
          <Txt c={c} size={11.5} w={700} color="#02060ec8">{an.line}</Txt>
        </div>
        {c.img || c.still || !c.M ? null : (
          <div style={F({ alignItems: "flex-end", gap: 3 * c.s, height: 26 * c.s })}>
            {[0, 1, 2, 3].map((k) => <c.M key={k} style={{ width: 4 * c.s, background: C.ink, borderRadius: 2 }} animate={{ height: [6 * c.s, 24 * c.s, 10 * c.s, 20 * c.s, 6 * c.s] }} transition={{ duration: 0.9, repeat: Infinity, delay: k * 0.15 }} />)}
          </div>
        )}
      </In>
      <Spacer />
    </>
  ) });

  S.push(recap(w, d, x.actions));
  return S;
}

function recap(w: Wrap, d: Derived, actions?: ReactNode): SlideDef {
  return { id: "recap", title: "That's a wrap", bg: `radial-gradient(circle at 15% 5%, #0d4a3a 0%, #071a1a 35%, ${C.ink} 75%)`, render: (c) => {
    const mt = w.tokens[0];
    const stats: [string, string, string][] = [];
    if (w.totalBets) stats.push(["Slips", String(w.totalBets), "#fff"]);
    if (w.totalBets) stats.push(["Record", `${w.record.wins}–${w.record.losses}${w.record.pushes ? `–${w.record.pushes}` : ""}`, "#fff"]);
    if (mt && mt.settled) stats.push([`P&L ${mt.token}`, fmt(mt.pnl, mt.token, { sign: true }), mt.pnl >= 0 ? C.green : C.red]);
    if (w.winRate != null) stats.push(["Win rate", pct(w.winRate), "#fff"]);
    if (w.biggestWin) stats.push(["Biggest win", `${fmt(w.biggestWin.profit, w.biggestWin.token, { sign: true })} ${w.biggestWin.token}`, C.amber]);
    if (w.streaks.longestWin) stats.push(["Best streak", `${w.streaks.longestWin} W`, "#fff"]);
    if (w.favourites.teams[0]) stats.push(["Backed most", w.favourites.teams[0].name, "#fff"]);
    if (d.calendar) stats.push(["Best month", MONTHS_LONG[d.calendar.best.i], "#fff"]);
    if (w.hilo) stats.push(["Hi-Lo rounds", String(w.hilo.rounds), "#fff"]);
    return (
      <>
        <In c={c} i={0}><Pill c={c}>{`2026 · ${short(w.wallet)}`}</Pill></In>
        <In c={c} i={1} style={col({ marginTop: 12 * c.s })}><Big c={c} size={60}>That's a</Big><Big c={c} size={60} color={C.green}>wrap.</Big></In>
        <In c={c} i={2} style={{ marginTop: 10 * c.s }}><Pill c={c} bg={C.green} size={12}>{w.totalBets || w.hilo ? w.archetype.name : "See you in 2027"}</Pill></In>
        <In c={c} i={3} style={F({ flexWrap: "wrap", gap: 8 * c.s, marginTop: 16 * c.s })}>
          {stats.slice(0, c.img ? 8 : 6).map(([k, v, color], i) => (
            <div key={k} style={col({ width: (W0 - 8) / 2 * c.s, background: "rgba(255,255,255,.06)", border: `1px solid rgba(255,255,255,.12)`, borderRadius: 14 * c.s, padding: `${9 * c.s}px ${12 * c.s}px`, transform: `rotate(${[-1, 0.8, 0.5, -0.6, 1, -0.8, 0.4, -0.4][i]}deg)` })}>
              <Eyebrow c={c} style={{ fontSize: 9.5 * c.s }}>{k}</Eyebrow>
              <Txt c={c} size={fitTxt(v, 19, 130)} w={900} color={color} style={{ marginTop: 3 * c.s }}>{clip(v, 22)}</Txt>
            </div>
          ))}
        </In>
        <Spacer />
        {!c.img && actions ? actions : null}
      </>
    );
  } };
}
