import { ImageResponse } from "next/og";
import { getWrap, isWallet } from "@/lib/divvy";
import { fmt, pct, short, usd } from "@/lib/format";
import { satoshiMedium, satoshiBold, satoshiBlack, shoulders900, logoSvg } from "@/lib/embedded-assets";
import { grainPng } from "@/lib/grain";
import { derive, validTz } from "@/lib/derive";
import { buildSlides } from "@/components/slides";
import { Frame } from "@/components/frame";
import { allEntries, standing } from "@/lib/leaderboard";

export const runtime = "nodejs";
export const maxDuration = 26;
// Fonts and logo are embedded (lib/embedded-assets.ts) so this works on Netlify/Render/any host without filesystem reads.
const buf = (b64: string) => Buffer.from(b64, "base64");
let fontsP: Promise<any[]> | null = null;
const fonts = () => (fontsP ??= Promise.resolve([
  { name: "Satoshi", data: buf(satoshiMedium), weight: 500 as const },
  { name: "Satoshi", data: buf(satoshiBold), weight: 700 as const },
  { name: "Satoshi", data: buf(satoshiBlack), weight: 900 as const },
  { name: "Shoulders", data: buf(shoulders900), weight: 900 as const },
]));
const logo = async () => `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString("base64")}`;

// Netlify's CDN ignores the query string unless told otherwise; without this, ?slide=rank and ?slide=rhythm returned the same image.
const VARY = { "netlify-vary": "query", "netlify-cdn-cache-control": "public, max-age=300" };

const INK = "#02060e", GREEN = "#00e49a", RED = "#f05b55", AMBER = "#ffb341", STEEL = "#abb4c3", INK2 = "#080d18", INK3 = "#1a1f2e";

export async function GET(req: Request, ctx: { params: Promise<{ wallet: string }> }) {
  const { wallet } = await ctx.params;
  if (!isWallet(wallet)) return new Response("bad wallet", { status: 400 });
  const url = new URL(req.url);
  const format = url.searchParams.get("format") ?? "story";
  const slideId = url.searchParams.get("slide");
  const [w, fs_, lg] = await Promise.all([getWrap(wallet), fonts(), logo()]);
  if (slideId) {
    // One story slide as a 1080x1920 PNG: same renderer as the live story.
    const tz = validTz(url.searchParams.get("tz"));
    const st = slideId === "rank" ? await allEntries().then((l) => standing(l, wallet)).catch(() => null) : null;
    const slides = buildSlides(w, derive(w, tz), { standing: st });
    const slide = slides.find((x) => x.id === slideId);
    if (!slide) return new Response("no such slide for this wallet", { status: 404 });
    const dark = `data:image/svg+xml;base64,${Buffer.from(logoSvg.replace(/fill:#fff\b/g, "fill:#02060e")).toString("base64")}`;
    const res = new ImageResponse(<Frame slide={slide} wallet={wallet} logo={lg} logoDark={dark} grain={grainPng} />, { width: 1080, height: 1920, fonts: fs_ });
    const buf = await res.arrayBuffer();
    const headers: Record<string, string> = { "content-type": "image/png", "cache-control": "public, max-age=300", ...VARY };
    if (url.searchParams.get("download") === "1") headers["content-disposition"] = `attachment; filename="divvy-2026-${slideId}-${wallet.slice(0, 6)}.png"`;
    return new Response(buf, { headers });
  }
  const W = format === "og" ? 1200 : 1080, H = format === "story" ? 1920 : format === "og" ? 630 : 1080;
  const s = W / 1080 * (format === "og" ? 0.62 : 1);
  const mt = w.tokens[0];
  const up = (mt?.pnl ?? 0) >= 0;
  const stat = (k: string, v: string, c = "#fff") => (
    <div style={{ display: "flex", flexDirection: "column", background: INK2, border: `2px solid ${INK3}`, borderRadius: 24 * s, padding: `${22 * s}px ${26 * s}px`, flex: 1 }}>
      <div style={{ fontSize: 22 * s, fontWeight: 700, letterSpacing: 4 * s, color: STEEL, textTransform: "uppercase" }}>{k}</div>
      <div style={{ display: "flex", fontSize: (v.length > 16 ? 32 : v.length > 8 ? (format === "square" ? 33 : 40) : 54) * s, fontWeight: 900, color: c, marginTop: 8 * s, lineHeight: 1.05, whiteSpace: "nowrap" }}>{v}</div>
    </div>
  );
  const record = `${w.record.wins}–${w.record.losses}${w.record.pushes ? `–${w.record.pushes}` : ""}`;
  const big = w.biggestWin ? `${fmt(w.biggestWin.profit, w.biggestWin.token, { sign: true })} ${w.biggestWin.token}` : "—";
  const league = w.favourites.leagues[0]?.name ?? "—";
  const story = format === "story";
  const square = format === "square";
  const longest = Math.max(...w.archetype.name.split(" ").map((x) => x.length));
  const avail = (W - 2 * (story ? 80 : 64) * s);
  const archSize = Math.min((story ? 260 : square ? 150 : 190) * s, avail / (longest * 0.5));

  const el = (
    <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: INK, color: "#fff", fontFamily: "Satoshi", padding: (story ? 80 : 64) * s, position: "relative", overflow: "hidden" }}>
      <div style={{ position: "absolute", right: -60 * s, bottom: story ? 300 * s : -80 * s, fontFamily: "Shoulders", fontSize: (story ? 900 : 700) * s, color: "#00e49a14", lineHeight: 0.8, display: "flex" }}>26</div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <img src={lg} height={44 * s} width={195 * s} />
        <div style={{ display: "flex", fontSize: 24 * s, fontWeight: 700, color: STEEL, border: `2px solid #ffffff30`, borderRadius: 999, padding: `${10 * s}px ${20 * s}px` }}>{short(w.wallet)}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: (story ? 120 : 44) * s }}>
        <div style={{ fontSize: 28 * s, fontWeight: 700, letterSpacing: 6 * s, color: STEEL }}>MY 2026 ON DIVVYBET</div>
        <div style={{ display: "flex", fontFamily: "Shoulders", fontSize: archSize, lineHeight: 0.85, marginTop: 18 * s, color: GREEN, textTransform: "uppercase" }}>{w.archetype.name}</div>
        <div style={{ fontSize: 36 * s, fontWeight: 700, marginTop: 18 * s, color: "#d6dbe4" }}>{w.archetype.line}</div>
      </div>
      {mt && mt.settled > 0 && (
        <div style={{ display: "flex", alignItems: "flex-end", gap: 20 * s, marginTop: (story ? 90 : 28) * s }}>
          <div style={{ display: "flex", fontFamily: "Shoulders", fontSize: (story ? 230 : square ? 120 : 150) * s, lineHeight: 0.82, color: up ? GREEN : RED }}>{fmt(mt.pnl, mt.token, { sign: true })}</div>
          <div style={{ display: "flex", flexDirection: "column", paddingBottom: 10 * s }}>
            <div style={{ fontSize: 40 * s, fontWeight: 900 }}>{mt.token}</div>
            <div style={{ fontSize: 24 * s, fontWeight: 700, color: STEEL }}>P&amp;L, settled</div>
          </div>
        </div>
      )}
      {mt && mt.settled > 0 && w.usdToday && (w.tokens.length > 1 || w.hilo) && (
        <div style={{ display: "flex", fontSize: 26 * s, fontWeight: 700, color: STEEL, marginTop: 18 * s }}>{`All games incl.${w.hilo ? " Hi-Lo" : " other tokens"} ≈ ${usd(w.usdToday.pnl)} at today's DivvyBet prices`}</div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 * s, marginTop: "auto" }}>
        <div style={{ display: "flex", gap: 16 * s }}>{stat("Slips", String(w.totalBets))}{stat("Record", record)}{stat("Win rate", w.winRate != null ? pct(w.winRate) : "—")}{square && stat("Best win", big.replace(/ \S+$/, ""), AMBER)}</div>
        {story && <div style={{ display: "flex", gap: 16 * s }}>{stat("Biggest win", big, AMBER)}{stat(w.hilo ? "Hi-Lo rounds" : "Best streak", w.hilo ? String(w.hilo.rounds) : `${w.streaks.longestWin} W`)}</div>}
        {story && <div style={{ display: "flex", gap: 16 * s }}>{stat("Top league", league)}{w.favourites.teams[0] && stat("Backed most", w.favourites.teams[0].name)}</div>}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22 * s, color: "#7d8594", marginTop: 14 * s }}>
          <span>Unofficial fan-made prototype · not affiliated with DivvyBet</span><span>divvy.bet</span>
        </div>
      </div>
    </div>
  );
  const res = new ImageResponse(el, { width: W, height: H, fonts: fs_, headers: { "cache-control": "public, max-age=300", ...VARY } });
  if (url.searchParams.get("download") === "1") {
    const buf = await res.arrayBuffer();
    return new Response(buf, { headers: { "content-type": "image/png", "content-disposition": `attachment; filename="divvy-2026-wrapped-${format}-${wallet.slice(0, 6)}.png"`, "cache-control": "no-store" } });
  }
  return res;
}
