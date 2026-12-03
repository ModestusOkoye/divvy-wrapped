// Emulates the WhatsApp in-app browser on Android: loads the story, taps Save (expects the press-and-hold image sheet),
// then records the video on the last slide and reports its size. BASE defaults to localhost.
import { chromium } from "playwright";
const base = process.env.BASE ?? "http://localhost:3210";
const W = process.argv[2] ?? "3NivxEWyuFNLpCEUVsC5AkjQHhxvSNcWCc3s7gk1eHZT";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  userAgent: "Mozilla/5.0 (Linux; Android 13; SM-A536B Build/TP1A.220624.014; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.135 Mobile Safari/537.36 WhatsApp/2.24.25.78" });
const page = await ctx.newPage();
const errs = []; page.on("pageerror", (e) => errs.push(String(e)));
const t0 = Date.now();
await page.goto(`${base}/w/${W}`, { waitUntil: "domcontentloaded" });
await page.waitForSelector(".slide2", { timeout: 60000 }); console.log("first slide visible after", Date.now() - t0, "ms");
await page.click(".act:first-child"); await page.waitForSelector(".sheet-img", { timeout: 20000 });
await page.waitForFunction(() => document.querySelector(".sheet-img")?.naturalWidth > 0, null, { timeout: 30000 });
console.log("in-app Save sheet ok, image", await page.evaluate(() => document.querySelector(".sheet-img").naturalWidth + "x" + document.querySelector(".sheet-img").naturalHeight));
await page.screenshot({ path: "/workspace/divvy-wrapped-shots/v2/inapp-save-sheet.png" });
const n = Number((await page.textContent(".topline span")).split("/")[1]);
await page.goto(`${base}/w/${W}?slide=${n - 1}`, { waitUntil: "networkidle" }); await page.waitForSelector(".slide2");
await page.getByText("Download your wrap as a video").click();
await page.getByText("Make my video").click();
await page.waitForSelector("video.sheet-img", { timeout: 120000 });
const info = await page.evaluate(async () => { const v = document.querySelector("video.sheet-img"); const b = await (await fetch(v.src)).blob(); return { type: b.type, kb: Math.round(b.size / 1024) }; });
console.log("video", JSON.stringify(info));
const b64 = await page.evaluate(async () => { const v = document.querySelector("video.sheet-img"); const b = await (await fetch(v.src)).blob(); const r = new FileReader(); return await new Promise((res) => { r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(b); }); });
const fs = await import("fs"); const out = `/workspace/divvy-wrapped-shots/v2/sample-wrap.${info.type.includes("mp4") ? "mp4" : "webm"}`; fs.writeFileSync(out, Buffer.from(b64, "base64")); console.log("saved", out);
await page.screenshot({ path: "/workspace/divvy-wrapped-shots/v2/video-ready.png" });
console.log("errors", errs);
await browser.close();
