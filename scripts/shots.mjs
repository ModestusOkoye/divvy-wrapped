// Usage: node scripts/shots.mjs <wallet> [prefix]
import { chromium } from "playwright";
import fs from "fs";
const wallet = process.argv[2]; const prefix = process.argv[3] ?? wallet.slice(0, 4);
const OUT = "/workspace/divvy-wrapped-shots"; fs.mkdirSync(OUT, { recursive: true });
const base = process.env.BASE ?? "http://localhost:3210";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const wrap = await (await fetch(`${base}/api/wrap/${wallet}`)).json();
await page.goto(`${base}/w/${wallet}?static=1`, { waitUntil: "networkidle" });
await page.waitForSelector(".slide", { timeout: 60000 });
const total = Number((await page.textContent(".topline span")).split("/")[1]);
for (let i = 0; i < total; i++) {
  await page.goto(`${base}/w/${wallet}?static=1&slide=${i}`, { waitUntil: "networkidle" });
  await page.waitForSelector(".slide"); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(700);
  const f = `${OUT}/${prefix}-${String(i + 1).padStart(2, "0")}.png`; await page.screenshot({ path: f }); console.log(f);
}
// landing + animated (non-static) check of slide 2 mid-animation
await page.goto(base, { waitUntil: "networkidle" }); await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/00-landing.png` });
await page.goto(`${base}/w/${wallet}?slide=1`, { waitUntil: "networkidle" }); await page.waitForSelector(".slide"); await page.waitForTimeout(2600); await page.screenshot({ path: `${OUT}/${prefix}-animated-slide2.png` });
console.log("slides", total, "bets", wrap.totalBets);
await browser.close();
