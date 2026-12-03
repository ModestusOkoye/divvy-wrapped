import { getWrap, isWallet } from "@/lib/divvy";
import { record } from "@/lib/leaderboard";
export const runtime = "nodejs";
export const maxDuration = 26;
export async function GET(req: Request, ctx: { params: Promise<{ wallet: string }> }) {
  const { wallet } = await ctx.params;
  if (!isWallet(wallet)) return Response.json({ error: "That doesn't look like a Solana address." }, { status: 400 });
  try {
    const fresh = new URL(req.url).searchParams.get("fresh") === "1";
    const w = await getWrap(wallet, fresh);
    await record(w).catch(() => {}); // every opened wrap joins the leaderboard
    return Response.json(w, { headers: { "cache-control": "no-store" } });
  } catch (e: any) {
    return Response.json({ error: "Couldn't reach DivvyBet's data right now. Try again in a moment.", detail: String(e?.message ?? e) }, { status: 502 });
  }
}
