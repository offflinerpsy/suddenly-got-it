// Captures every scene of the prototype for review. Usage: node shot.mjs <output dir>
import { chromium } from "@playwright/test";
import { preview } from "vite";
import { join } from "node:path";

const out = process.argv[2];
const server = await preview({ preview: { host: "127.0.0.1", port: 4176, strictPort: true }, logLevel: "silent" });
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text().slice(0, 200)); });
  await page.goto("http://127.0.0.1:4176/?lang=en");
  await page.waitForTimeout(1500);
  await page.locator('[data-render="webgl"]').waitFor({ timeout: 15000 }).catch(() => errors.push("webgl stage never appeared"));
  await page.screenshot({ path: join(out, "s0-asks.png"), fullPage: true });
  // A tab holds the end pose of its scene, which is what a still can show.
  for (const n of ["02", "03", "04", "05"]) {
    await page.getByRole("button", { name: new RegExp(n) }).first().click();
    await page.waitForTimeout(2200);
    await page.screenshot({ path: join(out, `s${Number(n) - 1}-held.png`), fullPage: true });
  }
  // The kick itself only exists while it plays: catch it mid-swing.
  await page.getByRole("button", { name: /01/ }).first().click();
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: /Play the kick/ }).click();
  // Wait for the kick tab to become active, then catch the boot mid-swing.
  await page.waitForFunction(() => [...document.querySelectorAll('[aria-label="Scenes"] button')][1]?.getAttribute("aria-pressed") === "true", null, { timeout: 5000 });
  await page.waitForTimeout(230);
  await page.screenshot({ path: join(out, "s1-live-kick.png"), fullPage: true });
  await page.waitForFunction(() => [...document.querySelectorAll('[aria-label="Scenes"] button')][2]?.getAttribute("aria-pressed") === "true", null, { timeout: 5000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: join(out, "s2-live-shake.png"), fullPage: true });
  const info = await page.evaluate(() => ({
    render: document.querySelector("[data-render]")?.getAttribute("data-render"),
    tabs: [...document.querySelectorAll('[aria-label="Scenes"] button')].map((b) => b.textContent),
    bubbles: document.querySelectorAll('[class*="rounded"]').length,
  }));
  console.log(JSON.stringify({ info, errors }, null, 1));
} finally {
  await browser?.close();
  server.httpServer.closeAllConnections();
  await new Promise((r) => server.httpServer.close(r));
}
