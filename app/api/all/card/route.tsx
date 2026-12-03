import { ImageResponse } from "next/og";
import { satoshiMedium, satoshiBold, satoshiBlack, shoulders900, logoSvg } from "@/lib/embedded-assets";
import { grainPng } from "@/lib/grain";
import { Frame } from "@/components/frame";
import { buildAllSlides } from "@/components/all/slides";
import { getAllWrap } from "@/lib/all/aggregate";
import { allEntries, allStanding } from "@/lib/all/leaderboard";
import { parseWallets } from "@/lib/all/params";

export const runtime = "nodejs";
export const maxDuration = 26;
const buf = (b64: string) => Buffer.from(b64, "base64");
let fontsP: Promise<any[]> | null = null;
const fonts = () => (fontsP ??= Promise.resolve([
  { name: "Satoshi", data: buf(satoshiMedium), weight: 500 as const },
  { name: "Satoshi", data: buf(satoshiBold), weight: 700 as const },
  { name: "Satoshi", data: buf(satoshiBlack), weight: 900 as const },
  { name: "Shoulders", data: buf(shoulders900), weight: 900 as const },
]));
const VARY = { "netlify-vary": "query", "netlify-cdn-cache-control": "public, max-age=300" };
const FOOT = "Unofficial fan-made prototype · not affiliated with DivvyBet";

// One /all story slide as a 1080x1920 PNG (same renderer as the live story). ?sol=&evm=&slide=<id>[&download=1]
export async function GET(req: Request) {
  const url = new URL(req.url);
  const { sol, evm, error } = parseWallets(url.searchParams);
  if (error) return new Response(error, { status: 400 });
  const slideId = url.searchParams.get("slide") ?? "recap";
  const [w0, fs_] = await Promise.all([getAllWrap(sol, evm), fonts()]);
  const w = url.searchParams.get("demo") === "1" ? { ...w0, demo: w0.demo ?? "public wallets" } : w0;
  const st = slideId === "rank" ? await allEntries().then((l) => allStanding(l, w.key)).catch(() => null) : null;
  const slide = buildAllSlides(w, { standing: st }).find((x) => x.id === slideId);
  if (!slide) return new Response("no such slide for this wrap", { status: 404 });
  const lg = `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString("base64")}`;
  const dark = `data:image/svg+xml;base64,${Buffer.from(logoSvg.replace(/fill:#fff\b/g, "fill:#02060e")).toString("base64")}`;
  const tag = w.demo ? "demo · public wallets" : [sol, evm].filter(Boolean).join(",").split(",").map((a) => `${a.slice(0, 4)}…${a.slice(-4)}`).slice(0, 3).join(" + ");
  const res = new ImageResponse(<Frame slide={slide} wallet={(sol ?? evm!).split(",")[0]} tag={tag} foot={FOOT} logo={lg} logoDark={dark} grain={grainPng} />, { width: 1080, height: 1920, fonts: fs_ });
  const out = await res.arrayBuffer();
  const headers: Record<string, string> = { "content-type": "image/png", "cache-control": "public, max-age=300", ...VARY };
  if (url.searchParams.get("download") === "1") headers["content-disposition"] = `attachment; filename="wrapped-2026-${slideId}.png"`;
  return new Response(out, { headers });
}
