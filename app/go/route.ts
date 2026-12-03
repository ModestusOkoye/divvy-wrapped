// No-JavaScript fallback for the wallet form (old in-app browsers): /go?w=<wallet> -> /w/<wallet>
import { isWallet } from "@/lib/divvy";
export function GET(req: Request) {
  const u = new URL(req.url);
  const w = (u.searchParams.get("w") ?? "").trim();
  return Response.redirect(new URL(isWallet(w) ? `/w/${w}` : "/?bad=1", u.origin), 303);
}
