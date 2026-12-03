import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push("PAGEERR " + String(e).slice(0, 600))); page.on("console", (m) => (m.type() === "error" || m.type() === "warning") && errors.push(m.type() + " " + m.text().slice(0, 6000)));
await page.goto(process.argv[2], { waitUntil: "networkidle" }); await page.waitForTimeout(3000);
console.log(errors.join("\n---\n"));
await browser.close();
