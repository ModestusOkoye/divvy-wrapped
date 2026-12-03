import type { Metadata } from "next";
import { getWrap, isWallet, type Wrap } from "@/lib/divvy";
import { record } from "@/lib/leaderboard";
import { short, usd, pct, fmt } from "@/lib/format";

export const dynamic = "force-dynamic";
export const maxDuration = 26;
export const metadata: Metadata = { title: "DivvyBet 2026 Wrapped · Battle", description: "Two DivvyBet wallets, side by side." };

type Row = { k: string; a: string; b: string; win: -1 | 0 | 1 | null };
const cmp = (x: number | null, y: number | null): -1 | 0 | 1 => (x == null && y == null ? 0 : x == null ? 1 : y == null ? -1 : x > y ? -1 : x < y ? 1 : 0);

function rows(A: Wrap, B: Wrap): Row[] {
  const mainPnl = (w: Wrap) => (w.tokens[0] ? `${fmt(w.tokens[0].pnl, w.tokens[0].token, { sign: true })} ${w.tokens[0].token}` : "—");
  return [
    { k: "Slips in 2026", a: String(A.totalBets), b: String(B.totalBets), win: cmp(A.totalBets, B.totalBets) },
    { k: "Win rate", a: A.winRate != null ? pct(A.winRate) : "—", b: B.winRate != null ? pct(B.winRate) : "—", win: cmp(A.winRate, B.winRate) },
    { k: "Profit ≈ USD today", a: (A.leader.pnlUsd > 0 ? "+" : "") + usd(A.leader.pnlUsd), b: (B.leader.pnlUsd > 0 ? "+" : "") + usd(B.leader.pnlUsd), win: cmp(A.leader.settled ? A.leader.pnlUsd : null, B.leader.settled ? B.leader.pnlUsd : null) },
    { k: "Biggest single win ≈ USD", a: A.leader.bestWinUsd ? usd(A.leader.bestWinUsd) : "—", b: B.leader.bestWinUsd ? usd(B.leader.bestWinUsd) : "—", win: cmp(A.leader.bestWinUsd || null, B.leader.bestWinUsd || null) },
    { k: "Longest win streak", a: `${A.streaks.longestWin} W`, b: `${B.streaks.longestWin} W`, win: cmp(A.streaks.longestWin, B.streaks.longestWin) },
    { k: "Main-pool P&L", a: mainPnl(A), b: mainPnl(B), win: null },
    { k: "Betting type", a: A.archetype.name, b: B.archetype.name, win: null },
    { k: "Backed most", a: A.favourites.teams[0]?.name ?? "—", b: B.favourites.teams[0]?.name ?? "—", win: null },
    { k: "Top league", a: A.favourites.leagues[0]?.name ?? "—", b: B.favourites.leagues[0]?.name ?? "—", win: null },
  ];
}

export default async function Battle({ searchParams }: { searchParams: Promise<{ a?: string; b?: string }> }) {
  const sp = await searchParams;
  const a = (sp.a ?? "").trim(), b = (sp.b ?? "").trim();
  const ok = isWallet(a) && isWallet(b) && a !== b;
  let A: Wrap | null = null, B: Wrap | null = null, error = "";
  if (ok) {
    try { [A, B] = await Promise.all([getWrap(a), getWrap(b)]); await Promise.all([record(A), record(B)]).catch(() => {}); }
    catch { error = "Couldn't reach DivvyBet's data right now. Refresh in a moment."; }
  }
  const R = A && B ? rows(A, B) : [];
  const score = R.reduce((s, r) => (r.win === -1 ? [s[0] + 1, s[1]] : r.win === 1 ? [s[0], s[1] + 1] : s), [0, 0]);
  return (
    <main className="page grain">
      <div className="page-top"><a href="/"><img src="/brand/divvy-logo.svg" alt="Divvy" /></a><span className="chip">2026 Wrapped</span></div>
      <span className="sticker" style={{ background: "#ffb341", color: "#02060e" }}>Wrapped battle</span>
      {!A || !B ? (
        <>
          <h1 className="page-h">Two wallets.<br /><em>One year.</em></h1>
          <p className="lead2">Put any two DivvyBet wallets side by side.</p>
          {error ? <p className="err">{error}</p> : null}
          {(sp.a || sp.b) && !ok && !error ? <p className="err">{a && b && a === b ? "Pick two different wallets." : "One of those doesn't look like a Solana address."}</p> : null}
          <form className="battle-form" action="/battle" method="get">
            <input name="a" defaultValue={a} placeholder="Wallet A" spellCheck={false} autoCapitalize="off" />
            <div className="vs">VS</div>
            <input name="b" defaultValue={b} placeholder="Wallet B" spellCheck={false} autoCapitalize="off" />
            <button type="submit">Battle</button>
          </form>
        </>
      ) : (
        <>
          <h1 className="page-h" style={{ fontSize: "clamp(60px, 18vw, 110px)" }}>{score[0] === score[1] ? <>Dead<br /><em>heat.</em></> : <>{short(score[0] > score[1] ? a : b)}<br /><em>wins {Math.max(...score)}–{Math.min(...score)}</em></>}</h1>
          <div className="vs-head">
            <a href={`/w/${a}`} className="fighter" style={{ background: "#00e49a" }}><small>Wallet A</small><b>{short(a)}</b><span>{A.archetype.name}</span></a>
            <div className="vs-badge">VS</div>
            <a href={`/w/${b}`} className="fighter" style={{ background: "#f05b55", color: "#fff" }}><small>Wallet B</small><b>{short(b)}</b><span>{B.archetype.name}</span></a>
          </div>
          <div className="vs-table">
            {R.map((r) => (
              <div key={r.k} className="vs-row">
                <span className={`cell ${r.win === -1 ? "w" : ""}`}>{r.a}</span>
                <span className="lbl">{r.k}</span>
                <span className={`cell r ${r.win === 1 ? "w" : ""}`}>{r.b}</span>
              </div>
            ))}
          </div>
          <div className="row-btns">
            <a className="btn primary" href={`https://x.com/intent/post?text=${encodeURIComponent(`My DivvyBet 2026 Wrapped battle: ${short(a)} vs ${short(b)} 🥊 @DivvyBet`)}&url=${encodeURIComponent(`https://divvy-wrapped-2026.netlify.app/battle?a=${a}&b=${b}`)}`} target="_blank" rel="noopener noreferrer">Post on X</a>
            <a className="btn line" href="/leaderboard">Leaderboard</a>
          </div>
          <form className="battle-form" action="/battle" method="get" style={{ marginTop: 18 }}>
            <input type="hidden" name="a" value={a} />
            <input name="b" placeholder="Battle someone else" spellCheck={false} autoCapitalize="off" />
            <button type="submit">Go</button>
          </form>
          <div className="note">Bold green = better on that line.</div>
        </>
      )}
      <div className="foot">Unofficial fan-made prototype · not affiliated with DivvyBet</div>
    </main>
  );
}
