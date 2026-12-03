import fs from "fs/promises";
import path from "path";

type Store = { get(key: string): Promise<any | null>; set(key: string, value: any): Promise<void>; list(prefix: string): Promise<string[]>; delete(key: string): Promise<void> };

let storeP: Promise<Store> | null = null;
const LOCAL_DIR = path.join(process.cwd(), "wrap-cache");
const withTimeout = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<never>((_, r) => setTimeout(() => r(new Error(`storage timeout ${ms}ms`)), ms))]);
const safe = (k: string) => k.replace(/[^a-zA-Z0-9_.-]/g, "_");

async function makeStore(): Promise<Store> {
  try {
    const { getStore } = await import("@netlify/blobs");
    const s = getStore({ name: "divvy-wrapped", consistency: "strong" });
    await s.list({ prefix: "__probe__" });
    return {
      get: async (k) => withTimeout((async () => ((await s.getMetadata(k)) ? (await s.get(k, { type: "json" })) ?? null : null))(), 4000).catch(() => null),
      set: async (k, v) => { await withTimeout(s.setJSON(k, v), 6000); },
      list: async (prefix) => { const out: string[] = []; for await (const page of s.list({ prefix, paginate: true })) out.push(...page.blobs.map((b) => b.key)); return out; },
      delete: async (k) => { await withTimeout(s.delete(k), 6000); },
    };
  } catch {
    await fs.mkdir(LOCAL_DIR, { recursive: true }).catch(() => {});
    return {
      get: async (k) => { try { return JSON.parse(await fs.readFile(path.join(LOCAL_DIR, safe(k) + ".json"), "utf8")); } catch { return null; } },
      set: async (k, v) => { await fs.writeFile(path.join(LOCAL_DIR, safe(k) + ".json"), JSON.stringify(v)); },
      list: async (prefix) => (await fs.readdir(LOCAL_DIR).catch(() => [] as string[])).filter((f) => f.startsWith(safe(prefix)) && f.endsWith(".json")).map((f) => f.slice(0, -5).replace(safe(prefix), prefix)),
      delete: async (k) => { await fs.rm(path.join(LOCAL_DIR, safe(k) + ".json"), { force: true }); },
    };
  }
}
export const store = () => (storeP ??= makeStore());
export async function storeKind() { const s = await store(); return (s as any).__kind ?? (process.env.NETLIFY ? "netlify-blobs" : "local-files"); }
