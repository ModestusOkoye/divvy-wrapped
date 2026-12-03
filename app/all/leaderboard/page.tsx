import type { Metadata } from "next";
import { allEntries, allBoards } from "@/lib/all/leaderboard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "2026 Wrapped · cross-platform leaderboard", description: "Most money in play, biggest profit, most bets, most kinds of betting, most packs and biggest single win, across sports, prediction markets, casino, gacha and fantasy." };
const COLORS = ["#f05b55", "#00e49a", "#ffb341", "#b7a6ff", "#7dffd0"];
const ICON: Record<string, string> = { volume: "💸", profit: "💰", bets: "🎟️", categories: "🎲", platforms: "🌐", pulls: "🃏", bigwin: "🎯" };
const CATN: Record<string, string> = { sports: "sports", prediction: "predictions", casino: "casino", gacha: "gacha", fantasy: "fantasy" };
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const usd = (n: number, sign = false) => `${n < 0 ? "−" : sign && n > 0 ? "+" : ""}$${Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0 })}`;

export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ me?: string }> }) {
  const { me } = await searchParams;
  const list = await allEntries();
  const B = allBoards(list, 10);
  const pop = list.filter((e) => e.bets > 0).length;
  const fmtV = (id: string, v: number) => (id === "volume" || id === "bigwin" ? usd(v) : id === "profit" ? usd(v, true) : v.toLocaleString("en-US"));
  const link = (e: { sol: string | null; evm: string | null }) => `/all/w?${[e.sol ? `sol=${e.sol}` : "", e.evm ? `evm=${e.evm}` : ""].filter(Boolean).join("&")}`;
  return (
    <main className="page grain">
      <div className="page-top"><a href="/all"><img src="/brand/divvy-logo.svg" alt="Divvy" /></a><span className="chip">2026 Wrapped</span></div>
      <span className="sticker" style={{ background: "#fff", color: "#02060e" }}>Leaderboard</span>
      <h1 className="page-h">Who ran<br /><em>2026?</em></h1>
      <p className="lead2">{pop} wallets ranked. Every wallet that opens its wrap joins automatically.</p>
      <div className="boards">
        {B.map((b, bi) => (
          <section key={b.id} className="board" style={{ ["--c" as any]: COLORS[bi % COLORS.length], transform: `rotate(${[-0.6, 0.5, -0.4, 0.6, -0.3][bi]}deg)` }}>
            <header><span className="board-ic">{ICON[b.id]}</span><div><h2>{b.title}</h2><small>{b.unit} · {b.total} wallets</small></div></header>
            <ol>
              {b.rows.map((r) => (
                <li key={r.key} className={r.key === me ? "me" : ""}>
                  <span className="rk">{r.rank}</span>
                  <a href={link(r)} className="wl">{[r.sol, r.evm].filter(Boolean).join(",").split(",").map((a) => short(a)).slice(0, 3).join(" + ")}{r.rank === 1 ? <span className="award">👑 {b.award}</span> : null}<span className="sub2">{(r.categories?.length ? r.categories.map((c) => CATN[c] ?? c) : r.platforms).join(" · ")} · {r.personality}</span></a>
                  <span className="vv" style={{ color: b.id === "profit" ? (r.value >= 0 ? "#00e49a" : "#f05b55") : undefined }}>{fmtV(b.id, r.value)}</span>
                </li>
              ))}
              {!b.rows.length ? <li><span className="sub2">No wallets yet.</span></li> : null}
            </ol>
          </section>
        ))}
      </div>
      <div className="foot">Unofficial fan-made prototype · not affiliated with DivvyBet</div>
    </main>
  );
}
