import { lbDelete, lbList, type Scope } from "@/lib/lbstore";
export const runtime = "nodejs";
const SCOPES: Scope[] = ["all", "all-demo", "all-test", "divvy"];
const ok = (req: Request) => !!process.env.ADMIN_TOKEN && req.headers.get("x-admin-token") === process.env.ADMIN_TOKEN;
export async function GET(req: Request) {
  if (!ok(req)) return new Response("Not found", { status: 404 });
  const scope = new URL(req.url).searchParams.get("scope") as Scope;
  if (!SCOPES.includes(scope)) return Response.json({ error: "scope" }, { status: 400 });
  return Response.json(await lbList(scope, () => ({})));
}
export async function POST(req: Request) {
  if (!ok(req)) return new Response("Not found", { status: 404 });
  const { scope, keys } = await req.json().catch(() => ({}));
  if (!SCOPES.includes(scope) || !(keys === "all" || (Array.isArray(keys) && keys.every((k: unknown) => typeof k === "string")))) return Response.json({ error: "bad request" }, { status: 400 });
  return Response.json({ deleted: await lbDelete(scope, keys) });
}
