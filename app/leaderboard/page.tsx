import type { Metadata } from "next";
import { allEntries, boards } from "@/lib/leaderboard";
import { SEASON2_ASOF } from "@/lib/seeds";
import { short, usd } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "DivvyBet 2026 Wrapped · Leaderboard", description: "Biggest profit, most bets, longest streak, biggest single win and most loyal fan among DivvyBet Wrapped wallets." };

const COLORS = ["#f05b55", "#00e49a", "#ffb341", "#b7a6ff", "#7dffd0"];
const ICON: Record<string, string> = { profit: "💰", bets: "🎟️", streak: "🔥", bigwin: "🎯", fan: "🧣" };

export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ me?: string }> }) {
  const { me } = await searchParams;
  const list = await allEntries();
  const B = boards(list, 10);
  const pop = list.filter((e) => e.bets > 0).length;
  const fmtV = (id: string, v: number) => (id === "profit" || id === "bigwin" ? (id === "profit" && v > 0 ? "+" : "") + usd(v) : v.toLocaleString("en-US"));
  return (
    <main className="page grain">
      <div className="page-top"><a href="/"><img src="/brand/divvy-logo.svg" alt="Divvy" /></a><span className="chip">2026 Wrapped</span></div>
      <span className="sticker" style={{ background: "#fff", color: "#02060e" }}>Leaderboard</span>
      <h1 className="page-h">Who ran<br /><em>2026?</em></h1>
      <p className="lead2">{pop} wallets ranked. Every wallet that opens its wrap joins automatically.</p>
      <div className="boards">
        {B.map((b, bi) => (
          <section key={b.id} className="board" style={{ ["--c" as any]: COLORS[bi % COLORS.length], transform: `rotate(${[-0.6, 0.5, -0.4, 0.6, -0.3][bi]}deg)` }}>
            <header>
              <span className="board-ic">{ICON[b.id]}</span>
              <div><h2>{b.title}</h2><small>{b.unit} · {b.total} wallets</small></div>
            </header>
            <ol>
              {b.rows.map((r) => (
                <li key={r.wallet} className={r.wallet === me ? "me" : ""}>
                  <span className="rk">{r.rank}</span>
                  <a href={`/w/${r.wallet}`} className="wl">{short(r.wallet)}{r.rank === 1 ? <span className="award">👑 {b.award}</span> : null}{b.id === "fan" && r.fanTeam ? <span className="sub2">{r.fanTeam}</span> : null}{b.id === "bigwin" && r.bestWin ? <span className="sub2">{r.bestWin.match.slice(0, 34)}</span> : null}</a>
                  <span className="vv" style={{ color: b.id === "profit" ? (r.value >= 0 ? "#00e49a" : "#f05b55") : undefined }}>{fmtV(b.id, r.value)}</span>
                </li>
              ))}
              {!b.rows.length ? <li><span className="sub2">No wallets yet.</span></li> : null}
            </ol>
          </section>
        ))}
      </div>
      <form className="lb-form" action="/go" method="get">
        <input name="w" placeholder="Paste a Solana wallet to get ranked" spellCheck={false} autoCapitalize="off" />
        <button type="submit">Unwrap</button>
      </form>
      <div className="foot">Unofficial fan-made prototype · not affiliated with DivvyBet</div>
    </main>
  );
}
