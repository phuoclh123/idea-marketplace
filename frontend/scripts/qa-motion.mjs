// Motion QA: hero parallax/drag limits, scroll reveal, reduced-motion,
// overflow, FPS sample, screenshots + short video (desktop).
import { chromium } from "playwright-core";
import fs from "fs";

const exeDir = fs.readdirSync(`${process.env.HOME}/.cache/ms-playwright`)
  .filter((d) => d.startsWith("chromium_headless_shell")).sort().pop();
const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/${exeDir}/chrome-headless-shell-linux64/chrome-headless-shell`,
  args: ["--no-sandbox"],
});
const outDir = "../screenshots/motion";
fs.mkdirSync(outDir, { recursive: true });
const base = process.env.QA_BASE || "http://localhost:3211";
const results = {};

// ---- Desktop: hover parallax + drag + reveal + video ----
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: `${outDir}/video`, size: { width: 1280, height: 800 } },
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(3500);
const hero = page.locator("[data-hero-motion]");
await hero.scrollIntoViewIfNeeded();
const box = await hero.boundingBox();
results.heroBox = box && { w: Math.round(box.width), h: Math.round(box.height) };

const readVars = () => page.evaluate(() => {
  const el = document.querySelector("[data-hero-motion]");
  const cs = getComputedStyle(el);
  return {
    rx: cs.getPropertyValue("--hero-rx").trim(),
    ry: cs.getPropertyValue("--hero-ry").trim(),
    stageTransform: getComputedStyle(el.querySelector(".hero-tree-stage")).transform,
  };
});

// Hover to right edge -> rotateY positive but <= 8deg hover target.
await page.mouse.move(box.x + box.width * 0.92, box.y + box.height * 0.3, { steps: 24 });
await page.waitForTimeout(1400);
results.hoverRight = await readVars();
await page.screenshot({ path: `${outDir}/home-desktop-hover.png` });

// Drag far beyond limits -> clamped to ry<=14, rx within +-10.
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await page.mouse.move(box.x + box.width / 2 + 900, box.y + box.height / 2 - 700, { steps: 30 });
await page.waitForTimeout(900);
results.dragClamp = await readVars();
await page.screenshot({ path: `${outDir}/home-desktop-drag.png` });
await page.mouse.up();

// FPS sample while moving pointer in a circle over the hero.
results.fps = await page.evaluate(async () => {
  const el = document.querySelector("[data-hero-motion]");
  const rect = el.getBoundingClientRect();
  let frames = 0;
  const start = performance.now();
  await new Promise((resolve) => {
    const loop = () => {
      frames++;
      const t = (performance.now() - start) / 1000;
      const x = rect.left + rect.width / 2 + Math.cos(t * 3) * rect.width * 0.35;
      const y = rect.top + rect.height / 2 + Math.sin(t * 3) * rect.height * 0.3;
      el.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, pointerType: "mouse", bubbles: true }));
      if (performance.now() - start < 2000) requestAnimationFrame(loop);
      else resolve();
    };
    requestAnimationFrame(loop);
  });
  return Math.round(frames / ((performance.now() - start) / 1000));
});

// Scroll reveal: pending sections become visible after scrolling through.
results.revealBefore = await page.evaluate(() => ({
  pending: document.querySelectorAll(".reveal-pending").length,
  visible: document.querySelectorAll(".reveal-visible").length,
}));
await page.evaluate(async () => {
  const step = window.innerHeight * 0.7;
  for (let y = 0; y < document.body.scrollHeight; y += step) {
    window.scrollTo(0, y);
    await new Promise((r) => setTimeout(r, 420));
  }
  window.scrollTo(0, document.body.scrollHeight);
});
await page.waitForTimeout(1600);
results.revealAfter = await page.evaluate(() => ({
  pending: document.querySelectorAll(".reveal-pending").length,
  visible: document.querySelectorAll(".reveal-visible").length,
  overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
}));
await page.evaluate(() => window.scrollTo(0, window.innerHeight * 1.4));
await page.waitForTimeout(1200);
await page.screenshot({ path: `${outDir}/home-desktop-reveal.png` });
results.desktopErrors = errors;
await page.close();
await ctx.close();

// ---- Mobile: idle drift + overflow ----
const mctx = await browser.newContext({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});
const mpage = await mctx.newPage();
await mpage.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
await mpage.waitForTimeout(2500);
const samples = [];
for (let i = 0; i < 3; i++) {
  samples.push(await mpage.evaluate(() => {
    const el = document.querySelector("[data-hero-motion]");
    const cs = getComputedStyle(el);
    return { rx: cs.getPropertyValue("--hero-rx").trim(), ry: cs.getPropertyValue("--hero-ry").trim() };
  }));
  await mpage.waitForTimeout(1600);
}
results.mobileIdleSamples = samples;
results.mobileOverflowX = await mpage.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
await mpage.screenshot({ path: `${outDir}/home-mobile.png` });
await mpage.goto(`${base}/evidence`, { waitUntil: "domcontentloaded", timeout: 60000 });
await mpage.waitForTimeout(1800);
await mpage.evaluate(async () => {
  for (let y = 0; y < document.body.scrollHeight; y += 600) {
    window.scrollTo(0, y);
    await new Promise((r) => setTimeout(r, 350));
  }
});
await mpage.waitForTimeout(1200);
results.evidenceMobile = await mpage.evaluate(() => ({
  pending: document.querySelectorAll(".reveal-pending").length,
  visible: document.querySelectorAll(".reveal-visible").length,
  overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
}));
await mpage.screenshot({ path: `${outDir}/evidence-mobile.png` });
await mctx.close();

// ---- Evidence desktop screenshot ----
const epage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await epage.goto(`${base}/evidence`, { waitUntil: "domcontentloaded", timeout: 60000 });
await epage.waitForTimeout(2200);
results.evidenceDesktopOverflowX = await epage.evaluate(
  () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
);
await epage.screenshot({ path: `${outDir}/evidence-desktop.png` });
await epage.close();

// ---- Reduced motion: no transform, content visible ----
const rctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const rpage = await rctx.newPage();
await rpage.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
await rpage.waitForTimeout(2500);
const rbox = await rpage.locator("[data-hero-motion]").boundingBox();
await rpage.mouse.move(rbox.x + rbox.width * 0.9, rbox.y + rbox.height * 0.3, { steps: 10 });
await rpage.waitForTimeout(800);
results.reducedMotion = await rpage.evaluate(() => {
  const el = document.querySelector("[data-hero-motion]");
  return {
    stageTransform: getComputedStyle(el.querySelector(".hero-tree-stage")).transform,
    pending: document.querySelectorAll(".reveal-pending").length,
    heroHeading: document.body.innerText.includes("Discover, Protect"),
  };
});
await rctx.close();

await browser.close();
console.log(JSON.stringify(results, null, 1));
