"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";

const isWallet = (w: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(w.trim());
const LEAGUES = "PREMIER LEAGUE · LA LIGA · NBA · SERIE A · UFC · CHAMPIONS LEAGUE · ATP · NFL · BUNDESLIGA · LIGUE 1 · ";

export default function Home() {
  const [w, setW] = useState("");
  const [err, setErr] = useState("");
  const router = useRouter();
  const go = (addr: string) => {
    const a = addr.trim();
    if (!isWallet(a)) { setErr("That doesn't look like a Solana address."); return; }
    router.push(`/w/${a}`);
  };
  const connect = async () => {
    // Read-only: we only ask the wallet for its public address. Nothing is signed.
    const anyWin = window as any;
    const prov = anyWin.phantom?.solana ?? anyWin.solflare ?? anyWin.backpack ?? anyWin.solana;
    if (!prov) { setErr("No Solana wallet found in this browser. Paste your address instead."); return; }
    try { const r = await prov.connect(); const pk = (r?.publicKey ?? prov.publicKey)?.toString(); if (pk) go(pk); }
    catch { setErr("Wallet connection was cancelled."); }
  };
  return (
    <main className="land grain">
      <div className="ticker" style={{ bottom: "4%" }}><motion.div animate={{ x: ["0%", "-50%"] }} transition={{ duration: 40, repeat: Infinity, ease: "linear" }}>{LEAGUES.repeat(4)}</motion.div></div>
      <div className="land-top"><img src="/brand/divvy-logo.svg" alt="Divvy" /><span className="chip">2026 Wrapped</span></div>
      <motion.h1 initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 120, damping: 16 }}>
        Your year<em>on the slip.</em>
      </motion.h1>
      <p className="lead">Every DivvyBet ticket you played in 2026: the record, the profit, the one that hit.</p>
      <form className="form" action="/go" method="get" onSubmit={(e) => { e.preventDefault(); go(w); }}>
        <div className="field">
          <input name="w" placeholder="Paste your Solana wallet address" value={w} onChange={(e) => { setW(e.target.value); setErr(""); }} spellCheck={false} autoCapitalize="off" autoComplete="off" />
          <button className="go" type="submit">Unwrap</button>
        </div>
        <button className="ghost" type="button" onClick={connect}>Connect wallet (read-only)</button>
        {err ? <div className="err">{err}</div> : <div className="hint">No signing, no approvals. We only read public betting history.</div>}
      </form>
      <div className="land-links">
        <a href="/leaderboard">🏆 Leaderboard</a>
        <a href="/battle">🥊 Wrapped battle</a>
        <a href="/w/BynJrPRktNqGhbGDNednvYYLfF7vpqADnVnLppkg9P4B">👀 See an example</a>
      </div>
      <div className="foot">Unofficial fan-made prototype · not affiliated with DivvyBet</div>
    </main>
  );
}
