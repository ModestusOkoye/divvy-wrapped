import { allEntries, allBoards, allStanding, demoStanding } from "@/lib/all/leaderboard";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const u = new URL(req.url);
  const key = u.searchParams.get("key");
  const list = await allEntries();
  const body: any = { population: list.filter((e) => e.bets > 0).length, boards: allBoards(list, Math.min(50, Number(u.searchParams.get("n") ?? 10))) };
  if (key) body.me = allStanding(list, key) ?? (await demoStanding(list, key));
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}
