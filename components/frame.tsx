// PNG frame for one slide (Satori). 1080x1920 story by default; base unit s = 3.
import { Fragment, isValidElement } from "react";
import type { SlideDef } from "./slides";
import { C, F, col, type Ctx } from "./kit";

export function Frame({ slide, wallet, logo, logoDark, grain, W = 1080, H = 1920, tag, foot = "Unofficial fan-made prototype · not affiliated with DivvyBet" }: { slide: SlideDef; wallet: string; logo: string; logoDark: string; grain: string; W?: number; H?: number; tag?: string; foot?: string }) {
  const s = W / 360;
  const c: Ctx = { s, img: true, still: true };
  const light = !!slide.light;
  const ink = light ? "#02060eb0" : "#ffffffb0";
  const contentH = H / s - 70 - 56;
  // Satori lays a Fragment out as its own (row) box, so unwrap it into the column directly.
  const el = slide.render(c);
  const kids = isValidElement(el) && el.type === Fragment ? (el.props as any).children : el;
  return (
    <div style={F({ width: W, height: H, position: "relative", backgroundColor: C.ink, backgroundImage: slide.bg, fontFamily: "Satoshi", color: "#fff", overflow: "hidden" })}>
      <div style={F({ position: "absolute", left: 0, top: 0, width: W, height: H, backgroundImage: `url(${grain})`, backgroundSize: "256px 256px", backgroundRepeat: "repeat", opacity: 0.13 })} />
      <div style={F({ position: "absolute", left: 22 * s, right: 22 * s, top: 24 * s, justifyContent: "space-between", alignItems: "center" })}>
        <img src={light ? logoDark : logo} width={78 * s} height={17.6 * s} />
        <div style={F({ fontSize: 11 * s, fontWeight: 700, color: ink, border: `${1.2 * s}px solid ${light ? "#02060e40" : "#ffffff40"}`, borderRadius: 999, padding: `${4 * s}px ${10 * s}px` })}>{tag ?? `${wallet.slice(0, 4)}…${wallet.slice(-4)}`}</div>
      </div>
      <div style={col({ position: "absolute", left: 22 * s, top: 70 * s, width: 316 * s, height: contentH * s })}>{kids}</div>
      <div style={F({ position: "absolute", left: 0, right: 0, bottom: 20 * s, justifyContent: "center", fontSize: Math.min(9.5, 320 / (foot.length * 0.55)) * s, fontWeight: 700, color: light ? "#02060e90" : "#ffffff80" })}>{foot}</div>
    </div>
  );
}
