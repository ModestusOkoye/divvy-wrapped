"use client";

export const isInApp = () => typeof navigator !== "undefined" && /(WhatsApp|FBAN|FBAV|FB_IAB|Instagram|Twitter|TwitterAndroid|Line\/|Snapchat|TikTok|musical_ly|BytedanceWebview|Telegram|GSA\/|; wv\))/i.test(navigator.userAgent);
export const xIntent = (text: string, url: string) => `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;

export async function sharePng(pngUrl: string, filename: string, text: string, url: string): Promise<"shared" | "x" | "cancelled"> {
  const nav = navigator as any;
  try {
    if (nav.share && nav.canShare) {
      const blob = await (await fetch(pngUrl)).blob();
      const file = new File([blob], filename, { type: "image/png" });
      if (nav.canShare({ files: [file] })) { await nav.share({ files: [file], text: `${text} ${url}` }); return "shared"; }
    }
    if (nav.share) { await nav.share({ text, url }); return "shared"; }
  } catch (e: any) { if (e?.name === "AbortError") return "cancelled"; }
  window.open(xIntent(text, url), "_blank", "noopener");
  return "x";
}

export async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    try { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); const ok = document.execCommand("copy"); t.remove(); return ok; } catch { return false; }
  }
}

export function saveBlob(blob: Blob, name: string) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}

export function videoSupport(): { ok: boolean; mime: string | null; reason?: string } {
  if (typeof window === "undefined") return { ok: false, mime: null };
  const MR = (window as any).MediaRecorder;
  const canvas = document.createElement("canvas") as any;
  if (!MR) return { ok: false, mime: null, reason: "This browser can't record video (no MediaRecorder)." };
  if (!canvas.captureStream) return { ok: false, mime: null, reason: "This browser can't turn a canvas into video (no captureStream)." };
  const types = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1.4D401E,mp4a.40.2", "video/mp4;codecs=avc1,mp4a", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"];
  const mime = types.find((t) => { try { return MR.isTypeSupported(t); } catch { return false; } }) ?? null;
  return mime ? { ok: true, mime } : { ok: false, mime: null, reason: "No supported video format for recording." };
}

export async function recordVideo(opts: { images: string[]; audio: string; perSlide?: number; onProgress?: (p: number, label: string) => void }): Promise<{ blob: Blob; ext: string }> {
  const sup = videoSupport(); if (!sup.ok || !sup.mime) throw new Error(sup.reason ?? "Video recording not supported here.");
  const per = opts.perSlide ?? 2.6, fade = 0.35, W = 720, H = 1280;
  const prog = opts.onProgress ?? (() => {});
  const imgs: HTMLImageElement[] = new Array(opts.images.length);
  let done = 0;
  const load = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => res(im); im.onerror = () => rej(new Error("A slide image failed to load")); im.src = src; });
  for (let i = 0; i < opts.images.length; i += 4) {
    await Promise.all(opts.images.slice(i, i + 4).map(async (src, k) => { imgs[i + k] = await load(src); done++; prog((done / opts.images.length) * 0.35, `Rendering slides ${done}/${opts.images.length}`); }));
  }
  const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
  let audioTracks: MediaStreamTrack[] = []; let ac: AudioContext | null = null; let srcNode: AudioBufferSourceNode | null = null; let gain: GainNode | null = null;
  try {
    ac = new AC() as AudioContext; await ac.resume();
    const buf = await ac.decodeAudioData(await (await fetch(opts.audio)).arrayBuffer());
    srcNode = ac.createBufferSource(); srcNode.buffer = buf; srcNode.loop = true;
    gain = ac.createGain(); const dest = ac.createMediaStreamDestination();
    srcNode.connect(gain).connect(dest); audioTracks = dest.stream.getAudioTracks();
  } catch { audioTracks = []; }
  const canvas = document.createElement("canvas"); canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d")!;
  const stream: MediaStream = (canvas as any).captureStream(30);
  const mixed = new MediaStream([...stream.getVideoTracks(), ...audioTracks]);
  const rec = new MediaRecorder(mixed, { mimeType: sup.mime, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()));
  const total = per * imgs.length;
  const draw = (t: number) => {
    const i = Math.min(imgs.length - 1, Math.floor(t / per)); const lt = t - i * per;
    const paint = (im: HTMLImageElement, local: number, alpha: number) => {
      const z = 1 + 0.035 * (local / per); const w = W * z, h = H * z;
      g.globalAlpha = alpha; g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    };
    g.globalAlpha = 1; g.fillStyle = "#02060e"; g.fillRect(0, 0, W, H);
    paint(imgs[i], lt, 1);
    if (i + 1 < imgs.length && lt > per - fade) paint(imgs[i + 1], 0, (lt - (per - fade)) / fade);
    g.globalAlpha = 1;
  };
  draw(0);
  rec.start(250);
  srcNode?.start();
  if (gain && ac) { gain.gain.setValueAtTime(0, ac.currentTime); gain.gain.linearRampToValueAtTime(1, ac.currentTime + 0.3); gain.gain.setValueAtTime(1, ac.currentTime + total - 0.8); gain.gain.linearRampToValueAtTime(0, ac.currentTime + total); }
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      draw(Math.min(t, total - 0.001)); prog(0.35 + 0.65 * Math.min(1, t / total), "Recording your wrap");
      if (t >= total) return resolve();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  rec.stop(); await stopped;
  try { srcNode?.stop(); ac?.close(); } catch {}
  const type = sup.mime.split(";")[0];
  return { blob: new Blob(chunks, { type }), ext: type.includes("mp4") ? "mp4" : "webm" };
}
