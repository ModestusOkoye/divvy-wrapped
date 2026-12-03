"use client";
import { useState } from "react";
import { motion } from "motion/react";

const isSol = (w: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(w);
const isEvm = (w: string) => /^0x[0-9a-fA-F]{40}$/.test(w);
const list = (s: string) => s.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
const TICKER = "SPORTSBOOK · PREDICTIONS · CASINO · GACHA · FANTASY · ";
const DEMO_Q = "sol=2Rg7odgfs1CfxcvopAmUrjuQSjW2Pmg16eXTM7n2vkTN&evm=0x3a899003f7523c4a8b8a553ae24eaf4916e39dcd,0x0a09a816b131c7a774710bda7617ea268d611d73,0x4f717a525f8dcbb0e3b30d92a998cf66f798d405&demo=1";

export default function AllHome() {
  const [sol, setSol] = useState(""), [evm, setEvm] = useState(""), [err, setErr] = useState("");
  const go = () => {
    const s = list(sol), e = list(evm);
    if (!s.length && !e.length) return setErr("Paste at least one address.");
    if (s.length > 2 || e.length > 3) return setErr("Up to 2 Solana and 3 0x addresses.");
    const badS = s.find((x) => !isSol(x)), badE = e.find((x) => !isEvm(x));
    if (badS) return setErr(isEvm(badS) ? "That's a 0x address: put it in the second box." : "That Solana address doesn't look right.");
    if (badE) return setErr(isSol(badE) ? "That's a Solana address: put it in the first box." : "That 0x address doesn't look right.");
    window.location.href = `/all/w?${[s.length ? `sol=${s.join(",")}` : "", e.length ? `evm=${e.map((x) => x.toLowerCase()).join(",")}` : ""].filter(Boolean).join("&")}`;
  };
  const [open, setOpen] = useState<{ phantom: string; metamask: string } | null>(null);
  const connect = async () => {
    const anyWin = window as any;
    const sp = anyWin.phantom?.solana ?? anyWin.solflare ?? anyWin.backpack ?? anyWin.solana;
    const ep = anyWin.ethereum;
    if (!sp && !ep) {
      if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        const here = window.location.href, enc = encodeURIComponent;
        setOpen({ phantom: `https://phantom.com/ul/browse/${enc(here)}?ref=${enc(window.location.origin)}`, metamask: `https://link.metamask.io/dapp/${here.replace(/^https?:\/\//, "")}` });
        return setErr("");
      }
      return setErr("No wallet found in this browser. Paste your address instead.");
    }
    let got = false, cancelled = false;
    if (sp) { try { const r = await sp.connect(); const pk = (r?.publicKey ?? sp.publicKey)?.toString(); if (pk) { setSol((v) => (list(v).includes(pk) ? v : [...list(v), pk].join(", "))); got = true; } } catch { cancelled = true; } }
    if (ep) { try { const a: string[] = await ep.request({ method: "eth_requestAccounts" }); if (a?.[0]) { const x = a[0].toLowerCase(); setEvm((v) => (list(v).map((y) => y.toLowerCase()).includes(x) ? v : [...list(v), x].join(", "))); got = true; } } catch { cancelled = true; } }
    setErr(got || !cancelled ? "" : "Wallet connection was cancelled.");
  };
  return (
    <main className="land grain">
      <div className="ticker" style={{ bottom: "4%" }}><motion.div animate={{ x: ["0%", "-50%"] }} transition={{ duration: 40, repeat: Infinity, ease: "linear" }}>{TICKER.repeat(4)}</motion.div></div>
      <div className="land-top"><img src="/brand/divvy-logo.svg" alt="Divvy" /><span className="chip">2026 Wrapped</span></div>
      <motion.h1 initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 120, damping: 16 }} style={{ marginTop: "5vh", fontSize: "clamp(58px, 16vw, 104px)", whiteSpace: "nowrap" }}>
        Every bet<em>one story.</em>
      </motion.h1>
      <p className="lead">Slips, predictions, spins, packs and fantasy picks. Your whole 2026 in one wrap.</p>
      <form className="form" style={{ marginTop: 22 }} action="/all/w" method="get" onSubmit={(e) => { e.preventDefault(); go(); }}>
        <div className="field"><input name="sol" aria-label="Solana wallet" placeholder="Solana wallet (add more with commas)" value={sol} onChange={(e) => { setSol(e.target.value); setErr(""); }} spellCheck={false} autoCapitalize="off" autoComplete="off" /></div>
        <div className="field"><input name="evm" aria-label="0x wallet" placeholder="0x wallet, optional (add more with commas)" value={evm} onChange={(e) => { setEvm(e.target.value); setErr(""); }} spellCheck={false} autoCapitalize="off" autoComplete="off" /></div>
        <button className="go" type="submit" style={{ padding: 16, borderRadius: 14, fontSize: 17 }}>Unwrap my 2026</button>
        <button className="ghost" type="button" onClick={connect}>Connect wallet (read-only)</button>
        {open && <div className="hint">Open this page inside your wallet app: <a href={open.phantom}>Phantom</a> · <a href={open.metamask}>MetaMask</a></div>}
        {err ? <div className="err">{err}</div> : <div className="hint">No signing, no approvals. Read-only. Bet from more than one wallet? Add up to 2 Solana and 3 0x and we blend them into one wrap.</div>}
      </form>
      <div className="land-links">
        <a href={`/all/w?${DEMO_Q}`}>👀 See an example</a>
        <a href="/all/leaderboard">🏆 Leaderboard</a>
      </div>
      <div className="foot">Unofficial fan-made prototype · not affiliated with DivvyBet</div>
    </main>
  );
}
