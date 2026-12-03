import Story from "@/components/Story";
import type { Metadata } from "next";
import { getWrap, isWallet } from "@/lib/divvy";
import { record } from "@/lib/leaderboard";

export const maxDuration = 26;
export async function generateMetadata({ params }: { params: Promise<{ wallet: string }> }): Promise<Metadata> {
  const { wallet } = await params;
  const img = `/api/card/${wallet}?format=og`;
  return { title: "My DivvyBet 2026 Wrapped", description: "Slips, record, profit, rhythm, top wins and my betting type on DivvyBet in 2026.", openGraph: { images: [{ url: img, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", images: [img] } };
}

// Server-render the wrap when it's ready within ~7 s, so the first slide shows up even if the browser's JavaScript is slow,
// old or blocked (WhatsApp / X in-app browsers). The client fetches it itself otherwise.
async function initialWrap(wallet: string) {
  if (!isWallet(wallet)) return null;
  const t = new Promise<null>((r) => setTimeout(() => r(null), 7000));
  try {
    const w = await Promise.race([getWrap(wallet).then(async (w) => { await record(w).catch(() => {}); return w; }), t]);
    return w;
  } catch { return null; }
}

export default async function Page({ params, searchParams }: { params: Promise<{ wallet: string }>; searchParams: Promise<{ slide?: string; static?: string }> }) {
  const { wallet } = await params; const sp = await searchParams;
  const initial = await initialWrap(wallet);
  return (
    <>
      <Story wallet={wallet} initial={initial} startAt={sp.slide ? Number(sp.slide) : 0} still={sp.static === "1"} />
      <div className="nojs-fallback">
        This browser seems to be blocking the animated wrap. <a href={`/api/card/${wallet}?format=story`}>Open your wrap as an image</a>, or tap ⋯ and choose “Open in browser”.
      </div>
      <noscript><style>{`.nojs-fallback{opacity:1!important;pointer-events:auto!important;animation:none!important}`}</style></noscript>
    </>
  );
}
