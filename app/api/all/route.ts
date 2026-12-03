import { getAllWrap } from "@/lib/all/aggregate";
import { recordAll } from "@/lib/all/leaderboard";
import { parseWallets } from "@/lib/all/params";
import { setOrigin } from "@/lib/all/divvy-adapter";
export const runtime = "nodejs";
export const maxDuration = 26;
export async function GET(req: Request) {
  const u = new URL(req.url);
  setOrigin(u.origin);
  const { sol, evm, error } = parseWallets(u.searchParams);
  if (error) return Response.json({ error }, { status: 400 });
  try {
    const w = await getAllWrap(sol, evm, u.searchParams.get("fresh") === "1");
    await recordAll(w, u.searchParams.get("test") === "1").catch(() => {});
    return Response.json(w, { headers: { "cache-control": "no-store" } });
  } catch (e: any) {
    return Response.json({ error: "Couldn't load the platforms right now. Try again in a moment.", detail: String(e?.message ?? e).slice(0, 200) }, { status: 502 });
  }
}
