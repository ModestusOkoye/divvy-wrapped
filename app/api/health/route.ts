import { store } from "@/lib/store";
import { dbStatus } from "@/lib/lbstore";
export const runtime = "nodejs";
const withTimeout = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, r) => setTimeout(() => r(new Error(`timeout ${ms}ms`)), ms))]);
export async function GET() {
  const out: Record<string, any> = {};
  const step = async (k: string, f: () => Promise<any>) => { const t = Date.now(); try { const v = await withTimeout(f(), 8000); out[k] = { ok: true, ms: Date.now() - t, v }; } catch (e: any) { out[k] = { ok: false, ms: Date.now() - t, err: String(e?.message ?? e) }; } };
  await step("set", async () => { await (await store()).set("health/ping", { at: new Date().toISOString() }); return "ok"; });
  await step("get", async () => (await store()).get("health/ping"));
  await step("getMissing", async () => (await store()).get(`health/missing/${Date.now()}`));
  await step("database", async () => dbStatus());
  await step("divvyApi", async () => (await fetch("https://api.divvy.bet/houses", { headers: { "user-agent": "divvy-wrapped-prototype/0.2" }, cache: "no-store" })).status);
  return Response.json(out, { headers: { "cache-control": "no-store" } });
}
