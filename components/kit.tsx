// Shared visual kit. Every element here renders identically in the browser (React DOM + Motion) and in Satori (PNG cards),
// so each slide is written once. Rules for Satori: inline styles only, every <div> with children uses display:flex, SVG for shapes.
import type { CSSProperties, ReactNode } from "react";

// M = motion.div, injected by the live story only (keeps Motion out of the server/Satori bundle).
export type Ctx = { s: number; img: boolean; still: boolean; M?: any };
export const W0 = 316; // content width in base units (360 frame - 2 x 22 padding)
export const C = { ink: "#02060e", ink2: "#080d18", ink3: "#1a1f2e", green: "#00e49a", green2: "#00d77d", deep: "#064b3e", red: "#f05b55", amber: "#ffb341", steel: "#abb4c3", paper: "#f4f1ea", white: "#ffffff" };
const q = (n: number) => Math.round(n * 100) / 100; // round SVG coords so server and browser trig agree (hydration)
export const F = (st: CSSProperties = {}): CSSProperties => ({ display: "flex", ...st });
export const col = (st: CSSProperties = {}): CSSProperties => ({ display: "flex", flexDirection: "column", ...st });

// Animated wrapper: plain div in images / still mode, spring entrance in the live story.
export function In({ c, i = 0, style, children, from = "up", rot = 0 }: { c: Ctx; i?: number; style?: CSSProperties; children?: ReactNode; from?: "up" | "pop" | "left" | "right" | "drop"; rot?: number }) {
  const st = Object.fromEntries(Object.entries({ display: "flex", ...style, ...(rot ? { transform: `rotate(${rot}deg)` } : {}) }).filter(([, v]) => v !== undefined)) as CSSProperties; // Satori chokes on undefined values
  if (c.img || c.still || !c.M) return <div style={st}>{children}</div>;
  const M = c.M;
  const { transform, ...rest } = st;
  const init = from === "pop" ? { scale: 0.4, opacity: 0, rotate: rot - 10 } : from === "left" ? { x: -60, opacity: 0, rotate: rot } : from === "right" ? { x: 60, opacity: 0, rotate: rot } : from === "drop" ? { y: -120, opacity: 0, rotate: rot + 8 } : { y: 34, opacity: 0, rotate: rot };
  return (
    <M style={rest} initial={init} animate={{ x: 0, y: 0, scale: 1, opacity: 1, rotate: rot }}
      transition={{ delay: 0.15 + i * 0.14, type: "spring", stiffness: from === "pop" ? 170 : 140, damping: from === "pop" ? 12 : 18 }}>
      {children}
    </M>
  );
}

export const Pill = ({ c, children, bg = "#fff", fg = C.ink, size = 13, style }: { c: Ctx; children: ReactNode; bg?: string; fg?: string; size?: number; style?: CSSProperties }) => (
  <div style={F({ alignSelf: "flex-start", background: bg, color: fg, borderRadius: 999 * c.s, padding: `${5 * c.s}px ${12 * c.s}px`, fontSize: size * c.s, fontWeight: 900, letterSpacing: 0.06 * size * c.s, textTransform: "uppercase", boxShadow: `0 ${2 * c.s}px 0 rgba(2,6,14,.25)`, whiteSpace: "nowrap", ...style })}>{children}</div>
);

export const Big = ({ c, size, color = "#fff", children, style }: { c: Ctx; size: number; color?: string; children: ReactNode; style?: CSSProperties }) => (
  <div style={F({ fontFamily: "Shoulders", fontWeight: 900, fontSize: size * c.s, lineHeight: 0.84, textTransform: "uppercase", color, letterSpacing: -0.005 * size * c.s, ...style })}>{children}</div>
);
export const Txt = ({ c, size = 15, w = 700, color, children, style }: { c: Ctx; size?: number; w?: number; color?: string; children: ReactNode; style?: CSSProperties }) => (
  <div style={F({ fontSize: size * c.s, fontWeight: w, lineHeight: 1.25, color, ...style })}>{children}</div>
);
export const Eyebrow = ({ c, children, color = "rgba(255,255,255,.72)", style }: { c: Ctx; children: ReactNode; color?: string; style?: CSSProperties }) => (
  <div style={F({ fontSize: 11 * c.s, fontWeight: 900, letterSpacing: 2 * c.s, textTransform: "uppercase", color, ...style })}>{children}</div>
);

// Fit condensed type: Big Shoulders ~0.5em per char, Satoshi Black ~0.62em.
export const fitBig = (t: string, max: number, avail = W0, lines = 0) => Math.max(16, Math.min(max, Math.floor(avail / (Math.max(1, ...t.split(/\s+/).map((x) => x.length)) * 0.5)), lines ? Math.floor((avail * lines) / (t.length * 0.52)) : 999));
export const fitTxt = (t: string, max: number, avail = W0) => Math.max(11, Math.min(max, Math.floor(avail / (Math.max(1, t.length) * 0.6))));
export const clip = (t: string, n: number) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);

// ---------- textures ----------
// Deterministic ids (same on server and client, so hydration and Satori agree). Identical args => identical defs, which is fine.
const id = (p: string, ...args: any[]) => { let h = 5381; for (const ch of JSON.stringify(args)) h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return `${p}${h.toString(36)}`; };
export function Halftone({ c, color = "rgba(2,6,14,.18)", gap = 7, r = 1.6, style }: { c: Ctx; color?: string; gap?: number; r?: number; style?: CSSProperties }) {
  const pid = id("ht", color, gap, r, c.s);
  return (
    <svg width="100%" height="100%" style={{ position: "absolute", left: 0, top: 0, ...style }}>
      <defs><pattern id={pid} width={gap * c.s} height={gap * c.s} patternUnits="userSpaceOnUse"><circle cx={gap * c.s / 2} cy={gap * c.s / 2} r={r * c.s} fill={color} /></pattern></defs>
      <rect width="100%" height="100%" fill={`url(#${pid})`} />
    </svg>
  );
}
export function Checks({ c, color = "rgba(2,6,14,.10)", size = 10, style }: { c: Ctx; color?: string; size?: number; style?: CSSProperties }) {
  const pid = id("ck", color, size, c.s); const z = size * c.s;
  return (
    <svg width="100%" height="100%" style={{ position: "absolute", left: 0, top: 0, ...style }}>
      <defs><pattern id={pid} width={z * 2} height={z * 2} patternUnits="userSpaceOnUse"><rect width={z} height={z} fill={color} /><rect x={z} y={z} width={z} height={z} fill={color} /></pattern></defs>
      <rect width="100%" height="100%" fill={`url(#${pid})`} />
    </svg>
  );
}
export function Rays({ c, color = "rgba(255,255,255,.35)", n = 22, cx = 50, cy = 50, style }: { c: Ctx; color?: string; n?: number; cx?: number; cy?: number; style?: CSSProperties }) {
  const tris: string[] = [];
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * Math.PI * 2, a1 = a0 + Math.PI / n;
    tris.push(`M${cx} ${cy} L${q(cx + 200 * Math.cos(a0))} ${q(cy + 200 * Math.sin(a0))} L${q(cx + 200 * Math.cos(a1))} ${q(cy + 200 * Math.sin(a1))} Z`);
  }
  return <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style={{ position: "absolute", left: 0, top: 0, ...style }}><path d={tris.join(" ")} fill={color} /></svg>;
}

// Ticket stub: notched sides, sunburst, dashed inner border, hatch corner marks. w/h in base units.
export function TicketShape({ c, w = W0, h, from, to, notchY = 0.5, rays = true }: { c: Ctx; w?: number; h: number; from: string; to: string; notchY?: number; rays?: boolean }) {
  const r = 14, nr = 11, y = h * notchY;
  const d = `M${r} 0 H${w - r} A${r} ${r} 0 0 1 ${w} ${r} V${y - nr} A${nr} ${nr} 0 0 0 ${w} ${y + nr} V${h - r} A${r} ${r} 0 0 1 ${w - r} ${h} H${r} A${r} ${r} 0 0 1 0 ${h - r} V${y + nr} A${nr} ${nr} 0 0 0 0 ${y - nr} V${r} A${r} ${r} 0 0 1 ${r} 0 Z`;
  const g = id("tg", w, h, from, to), cp = id("tc", w, h, notchY);
  const rayPath: string[] = []; const n = 28, cx = w * 0.5, cy = h * 0.5;
  for (let k = 0; k < n; k++) { const a0 = (k / n) * Math.PI * 2, a1 = a0 + Math.PI / n; rayPath.push(`M${q(cx)} ${q(cy)} L${q(cx + 600 * Math.cos(a0))} ${q(cy + 600 * Math.sin(a0))} L${q(cx + 600 * Math.cos(a1))} ${q(cy + 600 * Math.sin(a1))} Z`); }
  const hatch = (x: number, yy: number) => [0, 4, 8].map((o) => <line key={`${x}${yy}${o}`} x1={x + o} y1={yy} x2={x + o + 6} y2={yy - 6} stroke="rgba(2,6,14,.35)" strokeWidth={1.4} />);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w * c.s} height={h * c.s} style={{ position: "absolute", left: 0, top: 0 }}>
      <defs>
        <radialGradient id={g} cx="50%" cy="50%" r="75%"><stop offset="0%" stopColor={from} /><stop offset="100%" stopColor={to} /></radialGradient>
        <clipPath id={cp}><path d={d} /></clipPath>
      </defs>
      <path d={d} fill={`url(#${g})`} />
      {rays ? <g clipPath={`url(#${cp})`}><path d={rayPath.join(" ")} fill="rgba(255,255,255,.22)" /></g> : null}
      <rect x={9} y={9} width={w - 18} height={h - 18} rx={8} fill="none" stroke="rgba(2,6,14,.28)" strokeWidth={1.3} strokeDasharray="4 4" />
      <g>{hatch(16, h - 14)}{hatch(w - 34, 22)}</g>
    </svg>
  );
}

// Torn paper slip with zigzag top and bottom edges.
export function TornShape({ c, w = W0, h, fill = "#fff" }: { c: Ctx; w?: number; h: number; fill?: string }) {
  const z = 7, n = Math.round(w / z);
  let top = `M0 4`; for (let k = 1; k <= n; k++) top += ` L${(k * w) / n} ${k % 2 ? 0 : 4}`;
  let bot = ``; for (let k = n; k >= 0; k--) bot += ` L${(k * w) / n} ${h - (k % 2 ? 0 : 4)}`;
  return <svg viewBox={`0 0 ${w} ${h}`} width={w * c.s} height={h * c.s} style={{ position: "absolute", left: 0, top: 0 }}><path d={`${top} L${w} ${h - 4}${bot} Z`} fill={fill} /></svg>;
}

export function Barcode({ c, seed, w = 120, h = 26, color = C.ink, vertical = false }: { c: Ctx; seed: string; w?: number; h?: number; color?: string; vertical?: boolean }) {
  const bars: [number, number][] = []; let x = 0, k = 0;
  while (x < w && seed) { const ch = seed.charCodeAt(k % seed.length) + k * 7; const bw = 1 + (ch % 3); bars.push([x, bw]); x += bw + 1 + ((ch >> 2) % 2); k++; }
  const rects = bars.filter(([x0, bw]) => x0 + bw <= w).map(([x0, bw], i) => vertical ? <rect key={i} x={0} y={x0} width={h} height={bw} fill={color} /> : <rect key={i} x={x0} y={0} width={bw} height={h} fill={color} />);
  return vertical
    ? <svg viewBox={`0 0 ${h} ${w}`} width={h * c.s} height={w * c.s}>{rects}</svg>
    : <svg viewBox={`0 0 ${w} ${h}`} width={w * c.s} height={h * c.s}>{rects}</svg>;
}

// 3D toy tiles. kind: square | ball | pill | outline
export function Tile({ c, ch, kind = "square", color = C.green, fg = C.ink, size = 64 }: { c: Ctx; ch: string; kind?: "square" | "ball" | "pill" | "outline"; color?: string; fg?: string; size?: number }) {
  const z = size * c.s;
  // "outline" = a bare chunky digit with a hard sticker shadow (Satori has no text-stroke).
  if (kind === "outline") return <div style={F({ fontFamily: "Shoulders", fontWeight: 900, fontSize: z * 1.18, lineHeight: 0.8, color: color === "#fff" ? "#fff" : color, textShadow: `${3 * c.s}px ${4 * c.s}px 0 ${C.ink}`, padding: `0 ${4 * c.s}px ${4 * c.s}px 0` })}>{ch}</div>;
  const wd = kind === "pill" ? z * 0.72 : z;
  const radius = kind === "square" ? z * 0.22 : kind === "ball" ? z / 2 : z * 0.36;
  const bg = kind === "ball" ? `radial-gradient(circle at 32% 28%, #ffffff 0%, ${color} 26%, ${shade(color, -0.35)} 100%)` : `linear-gradient(160deg, ${shade(color, 0.35)} 0%, ${color} 45%, ${shade(color, -0.25)} 100%)`;
  return (
    <div style={F({ width: wd, height: z, borderRadius: radius, background: bg, boxShadow: `0 ${5 * c.s}px 0 ${shade(color, -0.45)}, 0 ${10 * c.s}px ${16 * c.s}px rgba(2,6,14,.35)`, alignItems: "center", justifyContent: "center", position: "relative" })}>
      <div style={F({ position: "absolute", left: wd * 0.14, top: z * 0.08, width: wd * 0.5, height: z * 0.16, borderRadius: 999, background: "rgba(255,255,255,.45)" })} />
      <div style={F({ fontFamily: "Shoulders", fontWeight: 900, fontSize: z * 0.78, lineHeight: 1, color: fg, marginTop: z * 0.04 })}>{ch}</div>
    </div>
  );
}
export function shade(hex: string, amt: number) {
  const h = hex.replace("#", ""); const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
  const ch = (v: number) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
export function TileRow({ c, text, size = 64, kinds, colors, gap = 8 }: { c: Ctx; text: string; size?: number; kinds?: ("square" | "ball" | "pill" | "outline")[]; colors?: string[]; gap?: number }) {
  const ks = kinds ?? ["square", "ball", "pill", "outline"]; const cs = colors ?? [C.green, C.red, C.amber, "#fff"];
  return <div style={F({ gap: gap * c.s, alignItems: "flex-end" })}>{text.split("").map((ch, i) => /[0-9A-Z%+−\-.,$]/i.test(ch) ? <Tile key={i} c={c} ch={ch} size={size} kind={ks[i % ks.length]} color={cs[i % cs.length]} fg={cs[i % cs.length] === C.red ? "#fff" : C.ink} /> : <div key={i} style={F({ width: size * 0.2 * c.s })} />)}</div>;
}

// ---------- icons (24x24 viewBox) ----------
export function Icon({ c, name, size = 28, color = C.ink }: { c: Ctx; name: "sun" | "half" | "moon" | "trophy" | "star" | "badge" | "ball" | "fire" | "note" | "crown" | "bolt"; size?: number; color?: string }) {
  const z = size * c.s;
  const p: Record<string, ReactNode> = {
    sun: <><circle cx="12" cy="12" r="5" fill={color} />{Array.from({ length: 8 }, (_, k) => { const a = (k * Math.PI) / 4; return <line key={k} x1={q(12 + 7.5 * Math.cos(a))} y1={q(12 + 7.5 * Math.sin(a))} x2={q(12 + 10.5 * Math.cos(a))} y2={q(12 + 10.5 * Math.sin(a))} stroke={color} strokeWidth="2.2" strokeLinecap="round" />; })}</>,
    half: <><path d="M4 15a8 8 0 0 1 16 0Z" fill={color} /><line x1="2" y1="18" x2="22" y2="18" stroke={color} strokeWidth="2.2" strokeLinecap="round" />{[-60, -90, -120, -30, -150].map((d, k) => { const a = (d * Math.PI) / 180; return <line key={k} x1={q(12 + 10 * Math.cos(a))} y1={q(15 + 10 * Math.sin(a))} x2={q(12 + 12.5 * Math.cos(a))} y2={q(15 + 12.5 * Math.sin(a))} stroke={color} strokeWidth="2" strokeLinecap="round" />; })}</>,
    moon: <><path d="M15.5 3.5A9 9 0 1 0 20.5 17 7.2 7.2 0 0 1 15.5 3.5Z" fill={color} /><circle cx="19" cy="5" r="1.2" fill={color} /><circle cx="21.5" cy="9.5" r=".8" fill={color} /></>,
    trophy: <><path d="M7 3h10v5a5 5 0 0 1-10 0Z" fill={color} /><path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4" stroke={color} strokeWidth="1.8" fill="none" /><rect x="10.8" y="12.5" width="2.4" height="4" fill={color} /><rect x="7.5" y="16.5" width="9" height="3.5" rx="1" fill={color} /></>,
    star: <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8Z" fill={color} />,
    badge: <><circle cx="12" cy="9" r="6.5" fill={color} /><path d="M8 14l-2 8 6-3 6 3-2-8" fill={color} /><circle cx="12" cy="9" r="3" fill="rgba(255,255,255,.55)" /></>,
    ball: <><circle cx="12" cy="12" r="9.5" fill="#fff" stroke={color} strokeWidth="1.8" /><path d="M12 7.5l4 2.9-1.5 4.7h-5L8 10.4Z" fill={color} /></>,
    fire: <path d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5 .2 2 1 3 2 3.5C11 8.5 11 5 12 2Z" fill={color} />,
    note: <><path d="M9 17V5l11-2v12" stroke={color} strokeWidth="2" fill="none" /><circle cx="6.5" cy="17.5" r="3" fill={color} /><circle cx="17.5" cy="15.5" r="3" fill={color} /></>,
    crown: <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5Z" fill={color} />,
    bolt: <path d="M13 2L4 14h6l-1 8 9-12h-6Z" fill={color} />,
  };
  return <svg viewBox="0 0 24 24" width={z} height={z}>{p[name]}</svg>;
}

// Glossy icon tile, like a sticker app icon.
export const IconTile = ({ c, name, color, size = 52 }: { c: Ctx; name: Parameters<typeof Icon>[0]["name"]; color: string; size?: number }) => (
  <div style={F({ width: size * c.s, height: size * c.s, borderRadius: size * 0.26 * c.s, background: `linear-gradient(155deg, #ffffff 0%, ${shade(color, 0.5)} 30%, ${color} 100%)`, boxShadow: `0 ${4 * c.s}px 0 ${shade(color, -0.4)}, 0 ${8 * c.s}px ${14 * c.s}px rgba(2,6,14,.3)`, alignItems: "center", justifyContent: "center", flexShrink: 0 })}>
    <Icon c={c} name={name} size={size * 0.56} color={C.ink} />
  </div>
);
