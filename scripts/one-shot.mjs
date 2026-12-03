import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true })).newPage();
const errs=[]; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
await p.goto(process.argv[2], { waitUntil: "networkidle", timeout: 90000 }); await p.waitForTimeout(3000);
await p.screenshot({ path: process.argv[3] }); console.log(errs.slice(0,5).join("\n").slice(0,2000)); console.log((await p.textContent("body")).slice(0,500));
await b.close();
