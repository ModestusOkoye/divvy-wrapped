import type { Metadata } from "next";
import AllStory from "@/components/all/AllStory";
import { getAllWrap } from "@/lib/all/aggregate";
import { recordAll } from "@/lib/all/leaderboard";
import { parseWallets } from "@/lib/all/params";
import { setOrigin } from "@/lib/all/divvy-adapter";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";
export const maxDuration = 26;
type SP = { sol?: string; evm?: string; slide?: string; static?: string; demo?: string; test?: string };

export async function generateMetadata({ searchParams }: { searchParams: Promise<SP> }): Promise<Metadata> {
  const sp = await searchParams; const { sol, evm, error } = parseWallets(sp as any);
  const q = [sol ? `sol=${sol}` : "", evm ? `evm=${evm}` : ""].filter(Boolean).join("&");
  return { title: "My 2026 betting Wrapped · everything blended", description: "Sports bets, prediction markets, casino spins, gacha packs and fantasy football: one 2026 story from public on-chain data.",
    openGraph: error ? undefined : { images: [{ url: `/api/all/card?${q}&slide=recap`, width: 1080, height: 1920 }] } };
}

// Wait briefly on the server so cached wraps render instantly; otherwise the client loads it (with a loading screen).
async function initialWrap(sol: string | null, evm: string | null, test = false) {
  const t = new Promise<null>((r) => setTimeout(() => r(null), 6000));
  try { return await Promise.race([getAllWrap(sol, evm).then(async (w) => { await recordAll(w, test).catch(() => {}); return w; }), t]); } catch { return null; }
}

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams; const { sol, evm, error } = parseWallets(sp as any);
  if (error) return (
    <main className="land grain"><div className="land-top"><a href="/all"><img src="/brand/divvy-logo.svg" alt="Divvy" /></a></div>
      <h1 style={{ marginTop: "10vh", fontSize: 72 }}>Offside.</h1><p className="lead">{error}</p><a className="btn primary" style={{ marginTop: 20 }} href="/all">Back</a></main>
  );
  const host = (await headers()).get("host"); if (host) setOrigin(`https://${host}`);
  const initial = await initialWrap(sol, evm, sp.test === "1");
  const q = [sol ? `sol=${sol}` : "", evm ? `evm=${evm}` : ""].filter(Boolean).join("&");
  return (
    <>
      <AllStory sol={sol} evm={evm} initial={initial} startAt={sp.slide ? Number(sp.slide) : 0} still={sp.static === "1"} demo={sp.demo === "1"} test={sp.test === "1"} />
      <div className="nojs-fallback">
        This browser seems to be blocking the animated wrap. <a href={`/api/all/card?${q}&slide=recap`}>Open your wrap as an image</a>, or tap ⋯ and choose “Open in browser”.
      </div>
      <noscript><style>{`.nojs-fallback{opacity:1!important;pointer-events:auto!important;animation:none!important}`}</style></noscript>
    </>
  );
}
