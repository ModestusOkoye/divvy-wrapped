// Usage: node scripts/shots-all.mjs "sol=..&evm=.." <prefix>   (BASE=http://localhost:3210)
// Mobile viewport screenshots of every slide (static mode) + an overflow check per slide.
import { chromium } from "playwright";
import fs from "fs";
const [qs, prefix] = process.argv.slice(2);
const OUT = process.env.OUT ?? "/workspace/divvy-wrapped-shots/all"; fs.mkdirSync(OUT, { recursive: true });
const base = process.env.BASE ?? "http://localhost:3210";
const vw = Number(process.env.VW ?? 390), vh = Number(process.env.VH ?? 844);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: "Africa/Lagos",
  userAgent: process.env.UA ?? "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36" });
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(`${base}/all/w?${qs}&static=1`, { waitUntil: "networkidle" });
await page.waitForSelector(".slide2", { timeout: 60000 });
await page.waitForTimeout(1500); // standing (leaderboard) slide may be inserted
const total = Number((await page.textContent(".topline span")).split("/")[1]);
const report = [];
for (let i = 0; i < total; i++) {
  await page.goto(`${base}/all/w?${qs}&static=1&slide=${i}`, { waitUntil: "networkidle" });
  try { await page.waitForSelector(".slide2", { timeout: 20000 }); } catch { const f = `${OUT}/${prefix}-${String(i + 1).padStart(2, "0")}-FAIL.png`; await page.screenshot({ path: f }); report.push(`${f} NO SLIDE`); continue; }
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1200);
  const info = await page.evaluate(() => {
    const el = document.querySelector(".slide2"); const r = el.getBoundingClientRect();
    const kids = [...el.querySelectorAll("*")].filter((k) => !k.closest("svg") || k.tagName.toLowerCase() === "svg"); let bottom = 0, right = 0, left = 1e9;
    for (const k of kids) { const b = k.getBoundingClientRect(); if (b.width && b.height) { bottom = Math.max(bottom, b.bottom); right = Math.max(right, b.right); left = Math.min(left, b.left); } }
    const act = document.querySelector(".actbar")?.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, contentBottom: bottom, right, left, vw: innerWidth, actTop: act?.top };
  });
  const f = `${OUT}/${prefix}-${String(i + 1).padStart(2, "0")}.png`; await page.screenshot({ path: f });
  const over = info.contentBottom > (info.actTop ?? 1e9) + 1 || info.right > info.vw + 1 || info.left < -1;
  report.push(`${f} ${over ? "OVERFLOW" : "ok"} contentBottom=${Math.round(info.contentBottom)} actTop=${Math.round(info.actTop)} right=${Math.round(info.right)}`);
}
console.log(report.join("\n")); console.log("slides", total, "errors", JSON.stringify(errors.slice(0, 5)).slice(0, 1500));
await browser.close();
