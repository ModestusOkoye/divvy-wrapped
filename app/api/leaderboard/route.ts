import { allEntries, boards, standing } from "@/lib/leaderboard";
import { isWallet } from "@/lib/divvy";
export const runtime = "nodejs";
export async function GET(req: Request) {
  const u = new URL(req.url);
  const wallet = u.searchParams.get("wallet");
  const list = await allEntries();
  const body: any = { population: list.filter((e) => e.bets > 0).length, boards: boards(list, Number(u.searchParams.get("n") ?? 10)) };
  if (wallet && isWallet(wallet)) body.me = standing(list, wallet);
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}
