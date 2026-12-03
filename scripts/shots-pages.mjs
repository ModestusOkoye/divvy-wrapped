// Usage: node scripts/shots-pages.mjs   (BASE=http://localhost:3210)  -> leaderboard, battle, landing on a mobile viewport
import { chromium } from "playwright";
import fs from "fs";
const OUT = "/workspace/divvy-wrapped-shots/v2"; fs.mkdirSync(OUT, { recursive: true });
const base = process.env.BASE ?? "http://localhost:3210";
const A = "BynJrPRktNqGhbGDNednvYYLfF7vpqADnVnLppkg9P4B", B = "3NivxEWyuFNLpCEUVsC5AkjQHhxvSNcWCc3s7gk1eHZT";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const shots = [["landing", "/"], ["leaderboard", `/leaderboard?me=${A}`], ["battle", `/battle?a=${A}&b=${B}`], ["battle-empty", "/battle"]];
for (const [name, path] of shots) {
  await page.goto(base + path, { waitUntil: "networkidle", timeout: 90000 }); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
  const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }); console.log(name, over ? "HORIZONTAL OVERFLOW" : "ok");
}
await browser.close();
