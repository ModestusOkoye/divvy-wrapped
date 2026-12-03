import { in2026, r2, monthOf, bump, topN, empty, getJson } from "./types";
import type { ReaderOut, SyncCtx, Row } from "./sync";
const CC = "https://gacha.collectorcrypt.com/api/userStats";
const MAX_PAGES = 8;

type Rec = { id: number; t: number; paid: number; bb: number; val: number; cat: string; name: string; img?: string };
function recOf(r: any): Rec | null {
  if (r.spin_status !== "confirmed") return null;
  const t = Date.parse(r.spin_txn_created_at) / 1000; if (!Number.isFinite(t)) return null;
  const md = r.hashlist_metadata?.content?.metadata ?? {}; const attrs: any[] = md.attributes ?? [];
  const at = (k: string) => attrs.find((a) => a.trait_type === k)?.value;
  return { id: Number(r.id), t, paid: r.spin_free_spin || r.spin_refunded ? 0 : Number(r.spin_cost ?? 0), bb: Number(r.buyback_refund_amount ?? 0) / 1e6, val: Number(at("Insured Value") ?? 0) || 0, cat: at("Category") ?? "Other", name: md.json_name || md.name || "Card",
    img: r.hashlist_metadata?.content?.files?.[0]?.cc_cdn ?? r.hashlist_metadata?.content?.links?.image };
}

export async function gacha(wallet: string, deadline: number, ctx: SyncCtx | null = null): Promise<ReaderOut> {
  const base = { id: "gacha" as const, name: "Collector Crypt", chain: "Solana" as const, kind: "Gacha packs" as const, wallet, betsLabel: "pulls", pnlSource: "ours" as const,
    pnlHow: "", favLabel: "Card categories" };
  const t0 = Date.now();
  const cur = ctx?.cursor ?? null;
  const byId = new Map<number, Rec>(); (ctx?.rows ?? []).forEach((r) => r.data?.id && byId.set(Number(r.data.id), r.data as Rec));
  const known = byId.size ? Math.max(...byId.keys()) : 0;
  const fresh = new Map<number, Rec>();
  let pages = 0, stopped = false, complete = !!cur?.complete, backLast: string | null = cur?.backLast ?? null;
  const page = async (last: string | null) => {
    const j: any = await getJson(`${CC}?wallet=${wallet}&count=1000${last ? `&last_id=${last}` : ""}`, { timeoutMs: 12000 }).catch(() => null);
    if (!j?.data) return null;
    pages++;
    const rows: any[] = j.data.linkedAll ?? [];
    for (const r of rows) { const x = recOf(r); if (x) fresh.set(x.id, x); }
    return { rows, more: !!j.data.pagination?.hasMore, last: j.data.pagination?.lastId != null ? String(j.data.pagination.lastId) : null };
  };
  let last: string | null = null, caught = !cur || !known;
  for (;;) {
    if (pages >= MAX_PAGES || Date.now() > deadline - 3000) { stopped = true; break; }
    const p = await page(last);
    if (!p) { if (!pages && !byId.size) return empty(base, "error", "Collector Crypt's gacha server didn't answer."); stopped = true; break; }
    const oldest = p.rows.at(-1);
    if (!p.more || (oldest && Date.parse(oldest.spin_txn_created_at) < Date.UTC(2026, 0, 1))) { complete = true; backLast = null; break; }
    last = p.last;
    if (!caught && oldest && Number(oldest.id) <= known) { caught = true; if (complete) break; if (backLast) last = backLast; continue; }
    if (caught) backLast = last;
  }
  const all = new Map(byId); fresh.forEach((v, k) => all.set(k, v));
  const _rows: Row[] = [...fresh.values()].map((x) => ({ raw_id: `gacha:${x.id}`, time: Math.floor(x.t), inUsd: r2(x.paid), outUsd: r2(x.bb), outcome: "pull", label: x.name.slice(0, 200), data: x }));
  const _cursor = { maxId: Math.max(known, ...fresh.keys(), 0), complete, backLast };
  const y = [...all.values()].filter((r) => in2026(r.t));
  if (!y.length) return { ...empty(base, "empty"), _rows, _cursor };
  const months = Array(12).fill(0); const cats = new Map<string, { count: number; volumeUsd: number }>();
  let spent = 0, back = 0, kept = 0, keptVal = 0, sold = 0, free = 0;
  let best: { name: string; valueUsd: number; image?: string; category?: string } | null = null;
  for (const r of y) {
    months[monthOf(r.t)]++;
    if (!r.paid) free++;
    spent += r.paid;
    bump(cats, r.cat, r.paid);
    if (r.bb > 0) { back += r.bb; sold++; } else { kept++; keptVal += r.val; }
    if (r.val && (!best || r.val > best.valueUsd)) best = { name: r.name, valueUsd: r.val, category: r.cat, image: r.img };
  }
  const pnl = back + keptVal - spent;
  return {
    ...base, status: "ok", bets: y.length, volumeUsd: r2(spent), pnlUsd: r2(pnl), months,
    bestWin: best ? { title: best.name, sub: `${best.category} · insured value`, profitUsd: r2(best.valueUsd) } : null,
    category: "gacha", favs: topN(cats, 4, "count"),
    gacha: { pulls: y.length, spentUsd: r2(spent), buybackUsd: r2(back), kept, keptValueUsd: r2(keptVal), soldBack: sold, bestPull: best ? { ...best, valueUsd: r2(best.valueUsd) } : null, categories: topN(cats, 4, "count") },
    partial: !complete ? { fetched: y.length, total: null, why: `Huge pack history: we read your latest ${y.length.toLocaleString("en-US")} pulls; open the wrap again for the rest.` } : null,
    note: free ? `${free} of your pulls were free or refunded.` : undefined,
    ms: Date.now() - t0, _rows, _cursor,
  };
}
