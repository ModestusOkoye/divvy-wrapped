"use client";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AllWrap } from "@/lib/all/aggregate";
import type { AllStanding } from "@/lib/all/leaderboard";
import { buildAllSlides, ANTHEM_FOR, shareLineAll } from "./slides";
import { W0, type Ctx } from "../kit";
import { isInApp, sharePng, copy, saveBlob, xIntent, videoSupport, recordVideo } from "@/lib/client";

const LONG = new Set(["mix", "bottom", "lines", "rank", "months"]);
const dur = (id: string) => (LONG.has(id) ? 9000 : 6500);
const TOP = 60, BOTTOM = 92;

export default function AllStory({ sol, evm, initial = null, startAt = 0, still = false, demo = false, test = false }: { sol: string | null; evm: string | null; initial?: AllWrap | null; startAt?: number; still?: boolean; demo?: boolean; test?: boolean }) {
  const qs = [sol ? `sol=${sol}` : "", evm ? `evm=${evm}` : "", demo ? "demo=1" : "", test ? "test=1" : ""].filter(Boolean).join("&");
  const wallet = [sol, evm].filter(Boolean).join("+");
  const [raw, setData] = useState<AllWrap | null>(initial);
  const data = useMemo(() => (raw ? { ...raw, demo: raw.demo ?? (demo ? "public wallets" : undefined) } : null), [raw, demo]);
  const [err, setErr] = useState<string | null>(null);
  const [tz, setTz] = useState("UTC");
  const [standing, setStanding] = useState<AllStanding | null>(null);
  const [i, setI] = useState(startAt);
  const [paused, setPaused] = useState(still);
  const [progress, setProgress] = useState(0);
  const [box, setBox] = useState({ w: 390, h: 844 });
  const [muted, setMuted] = useState(false);
  const [sheet, setSheet] = useState<null | { kind: "image"; src: string; title: string } | { kind: "video" }>(null);
  const [inApp, setInApp] = useState(false);
  const [mounted, setMounted] = useState(false);
  const storyRef = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const started = useRef(false);
  const raf = useRef<number>(0);
  const start = useRef(0);

  useEffect(() => {
    document.documentElement.dataset.hydrated = "1";
    try { setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"); } catch {}
    try { setMuted(localStorage.getItem("dw-muted") === "1"); } catch {}
    setInApp(isInApp());
    setMounted(true);
  }, []);
  useEffect(() => {
    if (initial) return;
    let alive = true;
    const load = (tries: number) => fetch(`/api/all?${qs}`).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error ?? "Something went wrong"); if (alive) setData(j); })
      .catch((e) => { if (tries > 0) setTimeout(() => load(tries - 1), 2500); else if (alive) setErr(String(e.message ?? e)); });
    load(1);
    return () => { alive = false; };
  }, [wallet, initial]);
  useEffect(() => {
    if (!data || !data.totals.bets) return;
    fetch(`/api/all/leaderboard?key=${encodeURIComponent(data.key)}&n=1`).then((r) => r.json()).then((j) => j.me && setStanding(j.me)).catch(() => {});
  }, [data, wallet]);
  useEffect(() => {
    const el = storyRef.current; if (!el) return;
    const upd = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    upd();
    const RO = (window as any).ResizeObserver;
    if (RO) { const ro = new RO(upd); ro.observe(el); return () => ro.disconnect(); }
    window.addEventListener("resize", upd); return () => window.removeEventListener("resize", upd);
  }, [data]);

  const anthem = { file: data ? ANTHEM_FOR[data.personality.id] ?? ANTHEM_FOR.rookie : ANTHEM_FOR.rookie };
  const startAudio = useCallback(() => {
    if (still || started.current || muted) return;
    started.current = true;
    try {
      const a = audio.current ?? new Audio(anthem.file);
      a.loop = true; a.volume = 0.55; audio.current = a;
      const p = a.play(); if (p && p.catch) p.catch(() => { started.current = false; });
    } catch { started.current = false; }
  }, [anthem.file, muted, still]);
  const toggleMute = () => {
    const m = !muted; setMuted(m);
    try { localStorage.setItem("dw-muted", m ? "1" : "0"); } catch {}
    if (m) audio.current?.pause(); else { started.current = false; setTimeout(() => startAudio(), 0); }
  };
  useEffect(() => {
    const vis = () => { if (document.hidden) audio.current?.pause(); else if (started.current && !muted) audio.current?.play().catch(() => {}); };
    document.addEventListener("visibilitychange", vis); return () => { document.removeEventListener("visibilitychange", vis); audio.current?.pause(); };
  }, [muted]);

  const origin = mounted ? window.location.origin : "https://divvy-wrapped-2026.netlify.app";
  const link = `${origin}/all/w?${qs}`;
  const text = data ? shareLineAll(data) : "";
  const cardUrl = (id: string, dl = false) => `/api/all/card?${qs}&slide=${id}${dl ? "&download=1" : ""}`;

  const actions = data ? (
    <RecapActions qs={qs} dataKey={data.key} link={link} text={text} onVideo={() => { setPaused(true); setSheet({ kind: "video" }); }} />
  ) : null;
  const ctaNode = data ? <CtaActions link={link} text={text} /> : null;
  const slides = useMemo(() => (data ? buildAllSlides(data, { standing, actions, cta: ctaNode }) : []), [data, standing, link, text]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = slides.length;
  const go = useCallback((dd: number) => { setI((x) => Math.min(Math.max(x + dd, 0), Math.max(n - 1, 0))); setProgress(0); start.current = performance.now(); }, [n]);
  const cur = slides[Math.min(i, Math.max(n - 1, 0))];

  useEffect(() => {
    if (!n || paused || sheet || i >= n - 1) return;
    const D = dur(cur?.id ?? "");
    start.current = performance.now() - progress * D;
    const tick = (t: number) => { const p = (t - start.current) / D; if (p >= 1) { go(1); return; } setProgress(p); raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [i, n, paused, go, sheet]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (sheet) return; if (e.key === "ArrowRight" || e.key === " ") { startAudio(); go(1); } if (e.key === "ArrowLeft") go(-1); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [go, sheet, startAudio]);

  if (err) return (<div className="stage"><div className="story" style={{ display: "flex", flexDirection: "column", padding: 28, justifyContent: "center", gap: 16 }}><div className="h-xl" style={{ fontSize: 64 }}>Offside.</div><p className="sub">{err}</p><a className="btn primary" href={`/all/w?${qs}`}>Try again</a><a className="btn line" href="/all">Back</a></div></div>);
  if (!data || !cur) return (
    <div className="stage"><div className="story grain" ref={storyRef} style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: 28 }}>
      <motion.div className="h-xl" style={{ fontSize: 72 }} animate={{ opacity: [0.35, 1, 0.35] }} transition={{ duration: 1.6, repeat: Infinity }}>Reading<br />every<br /><span style={{ color: "var(--amber)" }}>bet…</span></motion.div>
      <p className="sub" style={{ marginTop: 18 }}>Checking sportsbooks, prediction markets, casinos, gacha packs and fantasy football: DivvyBet, Closer, Polymarket, Jupiter, Limitless, Myriad, Riviera, Collector Crypt, Phygitals and Sport.fun. Big wallets can take up to 20 seconds.</p>
    </div></div>
  );

  const s = Math.max(0.78, Math.min(box.w / 360, (box.h - TOP - BOTTOM) / 520));
  // Server HTML renders slides fully visible (no entrance animation) so it reads even if JS never runs.
  const ctx: Ctx = { s, img: false, still, M: mounted ? motion.div : undefined };
  const light = !!cur.light;
  const fg = light ? "var(--ink)" : "#fff";

  const onSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (inApp) { setPaused(true); setSheet({ kind: "image", src: cardUrl(cur.id), title: cur.title }); return; }
    const a = document.createElement("a"); a.href = cardUrl(cur.id, true); a.download = `wrapped-2026-${cur.id}.png`; document.body.appendChild(a); a.click(); a.remove();
  };
  const onShare = async (e: React.MouseEvent) => {
    e.stopPropagation(); setPaused(true);
    await sharePng(cardUrl(cur.id), `wrapped-2026-${cur.id}.png`, text, link);
    setPaused(still);
  };

  return (
    <div className="stage">
      <div ref={storyRef} className="story grain" style={{ backgroundColor: "#02060e", backgroundImage: cur.bg, transition: "background-image .4s" }}
        onPointerDown={(e) => { startAudio(); if (!(e.target as HTMLElement).closest("a,button,input")) !still && setPaused(true); }}
        onPointerUp={() => !still && !sheet && setPaused(false)} onPointerCancel={() => !still && !sheet && setPaused(false)}
        onClick={(e) => { if ((e.target as HTMLElement).closest("a,button,input,.sheet")) return; const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); go(e.clientX - r.left < r.width * 0.3 ? -1 : 1); }}>
        <div className="bars">{slides.map((_, j) => (<div className="bar" key={j} style={{ background: light ? "#02060e30" : undefined }}><i style={{ width: j < i ? "100%" : j === i ? `${(i === n - 1 ? 1 : progress) * 100}%` : 0, background: fg }} /></div>))}</div>
        <div className="topline" style={{ color: light ? "#02060eb0" : undefined }}>
          <img src={light ? "/brand/divvy-logo-dark.svg" : "/brand/divvy-logo.svg"} alt="Divvy" />
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span>{i + 1}/{n}</span>
            {!still && <button className="iconbtn" aria-label={muted ? "Unmute" : "Mute"} onClick={(e) => { e.stopPropagation(); toggleMute(); }} style={{ color: fg, borderColor: light ? "#02060e40" : "#ffffff40" }}>{muted ? <SpeakerOff /> : <SpeakerOn />}</button>}
          </div>
        </div>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div key={cur.id} className="slide2" initial={still ? false : { opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.3 }}
            drag={still ? false : "x"} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.2} onDragEnd={(_, info) => { if (info.offset.x < -60) go(1); else if (info.offset.x > 60) go(-1); }}
            style={{ top: TOP, bottom: BOTTOM, left: `calc(50% - ${(W0 * s) / 2}px)`, width: W0 * s, color: fg }}>
            {cur.render(ctx)}
          </motion.div>
        </AnimatePresence>
        <div className="actbar">
          <button className="act" onClick={onSave} style={{ color: fg, borderColor: light ? "#02060e33" : "#ffffff33", background: light ? "#ffffff70" : "#02060e55" }}><DownIcon /> Save</button>
          <button className="act" onClick={onShare} style={{ color: light ? "#fff" : "var(--ink)", background: light ? "var(--ink)" : "#fff", borderColor: "transparent" }}><ShareIcon /> Share</button>
        </div>
        <div className="slide-foot" style={{ color: light ? "#02060e80" : undefined, fontSize: 9.5, bottom: 6, lineHeight: 1.2, padding: "0 18px", letterSpacing: 0 }}>Unofficial fan-made prototype · not affiliated with DivvyBet</div>

        {sheet && (
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            {sheet.kind === "image" ? (
              <>
                <div className="sheet-head"><b>{sheet.title}</b><button className="iconbtn" onClick={() => { setSheet(null); setPaused(still); }}>✕</button></div>
                <img src={sheet.src} alt={sheet.title} className="sheet-img" />
                <p className="sub" style={{ fontSize: 13, textAlign: "center" }}>Press and hold the image to save it. In WhatsApp or X, tap ⋯ then “Open in browser” for one-tap downloads.</p>
                <button className="btn primary" onClick={async () => { await sharePng(sheet.src, `wrapped-2026.png`, text, link); }}>Share</button>
              </>
            ) : <VideoSheet qs={qs} ids={slides.map((x) => x.id)} cardUrl={cardUrl} audio={anthem.file} text={text} link={link} onClose={() => { setSheet(null); setPaused(still); }} />}
          </div>
        )}
      </div>
    </div>
  );
}

function RecapActions({ qs, dataKey, link, text, onVideo }: { qs: string; dataKey: string; link: string; text: string; onVideo: () => void }) {
  const [copied, setCopied] = useState(false);
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }} onClick={stop} onPointerDown={stop}>
      <button className="btn primary" onClick={onVideo}>▶ Download your wrap as a video</button>
      <div style={{ display: "flex", gap: 8 }}>
        <a className="btn line" style={{ flex: 1 }} href={xIntent(text, link)} target="_blank" rel="noopener noreferrer">Post on X</a>
        <a className="btn line" style={{ flex: 1 }} href={`/all/leaderboard?me=${encodeURIComponent(dataKey)}`}>Leaderboard</a>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn line" style={{ flex: 1, fontSize: 13, padding: 10 }} onClick={async () => { setCopied(await copy(link)); }}>{copied ? "Link copied" : "Copy link"}</button>
        <a className="btn line" style={{ flex: 1, fontSize: 13, padding: 10 }} href="/all">Unwrap another</a>
      </div>
    </div>
  );
}

function CtaActions({ link, text }: { link: string; text: string }) {
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }} onClick={stop} onPointerDown={stop}>
      <a className="btn primary" style={{ background: "#02060e", color: "#fff", textAlign: "center" }} href="https://divvy.bet" target="_blank" rel="noopener noreferrer">Try DivvyBet →</a>
      <div style={{ display: "flex", gap: 8 }}>
        <a className="btn line" style={{ flex: 1, color: "#02060e", background: "#ffffffa0", borderColor: "transparent", textAlign: "center" }} href={xIntent(text, link)} target="_blank" rel="noopener noreferrer">Share on X</a>
        <a className="btn line" style={{ flex: 1, color: "#02060e", background: "#ffffffa0", borderColor: "transparent", textAlign: "center" }} href="/all">Unwrap another</a>
      </div>
    </div>
  );
}

function VideoSheet({ qs, ids, cardUrl, audio, text, link, onClose }: { qs: string; ids: string[]; cardUrl: (id: string, dl?: boolean) => string; audio: string; text: string; link: string; onClose: () => void }) {
  const [state, setState] = useState<{ p: number; label: string; out?: { url: string; blob: Blob; ext: string }; error?: string }>({ p: 0, label: "" });
  const sup = useMemo(() => videoSupport(), []);
  const run = async () => {
    setState({ p: 0.01, label: "Starting" });
    try {
      const { blob, ext } = await recordVideo({ images: ids.map((id) => cardUrl(id)), audio, onProgress: (p, label) => setState((s) => ({ ...s, p, label })) });
      setState({ p: 1, label: "Done", out: { url: URL.createObjectURL(blob), blob, ext } });
    } catch (e: any) { setState({ p: 0, label: "", error: String(e?.message ?? e) }); }
  };
  const shareVideo = async () => {
    const o = state.out!; const file = new File([o.blob], `wrapped-2026.${o.ext}`, { type: o.blob.type });
    const nav = navigator as any;
    try { if (nav.canShare?.({ files: [file] })) { await nav.share({ files: [file], text: `${text} ${link}` }); return; } } catch {}
    saveBlob(o.blob, file.name);
  };
  return (
    <>
      <div className="sheet-head"><b>Your wrap as a video</b><button className="iconbtn" onClick={onClose}>✕</button></div>
      {!sup.ok ? (
        <>
          <p className="sub">{sup.reason} Open this page in Chrome or Safari to record the video. Meanwhile you can save each slide as an image.</p>
          <a className="btn primary" href={`/api/all/card?${qs}&slide=recap&download=1`}>Save the recap card</a>
        </>
      ) : state.out ? (
        <>
          <video src={state.out.url} controls playsInline className="sheet-img" />
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn primary" style={{ flex: 1 }} onClick={() => saveBlob(state.out!.blob, `wrapped-2026.${state.out!.ext}`)}>Save .{state.out.ext}</button>
            <button className="btn line" style={{ flex: 1 }} onClick={shareVideo}>Share</button>
          </div>
          {state.out.ext === "webm" ? <p className="sub" style={{ fontSize: 12 }}>Your browser records WebM. Instagram and WhatsApp prefer MP4: Safari and recent Chrome record MP4.</p> : null}
        </>
      ) : state.p > 0 ? (
        <>
          <div className="track" style={{ height: 12 }}><i style={{ width: `${Math.round(state.p * 100)}%`, background: "var(--green)" }} /></div>
          <p className="sub">{state.label}… keep this tab open (about {Math.round(ids.length * 2.6)} seconds).</p>
        </>
      ) : (
        <>
          <p className="sub">{`${ids.length} slides with your anthem, about ${Math.round(ids.length * 2.6)} seconds, recorded right here in your browser. Nothing is uploaded.`}</p>
          {state.error ? <p className="err">{state.error}</p> : null}
          <button className="btn primary" onClick={run}>Make my video</button>
        </>
      )}
    </>
  );
}

const SpeakerOn = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 9v6h4l5 4V5L8 9Z" fill="currentColor" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>;
const SpeakerOff = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 9v6h4l5 4V5L8 9Z" fill="currentColor" /><path d="M17 9l5 6M22 9l-5 6" /></svg>;
const DownIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>;
const ShareIcon = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V4M7 9l5-5 5 5M5 14v6h14v-6" /></svg>;
