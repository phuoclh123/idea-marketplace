import { chromium } from "playwright-core";
import fs from "fs";
const exeDir = fs.readdirSync(`${process.env.HOME}/.cache/ms-playwright`).filter((d) => d.startsWith("chromium_headless_shell")).sort().pop();
const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/${exeDir}/chrome-headless-shell-linux64/chrome-headless-shell`,
  args: ["--no-sandbox"],
});
const outDir = "../screenshots/home-merged-live";
fs.mkdirSync(outDir, { recursive: true });
const results = {};
for (const [name, vp] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp });
  const page = await ctx.newPage();
  await page.route(/bsc-testnet|bnbchain\.org/, async (route) => {
    try {
      const req = route.request();
      const res = await fetch(req.url(), { method: req.method(), headers: { "content-type": "application/json" }, body: req.postData() ?? undefined });
      await route.fulfill({ status: res.status, contentType: "application/json", body: await res.text() });
    } catch { await route.abort(); }
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
  await page.goto("http://localhost:3223", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.evaluate(() => localStorage.setItem("idea-lang", "vi"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(7000);
  // trigger scroll reveals
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(800);
  results[name] = await page.evaluate(() => {
    const text = document.body.innerText;
    const count = (s) => text.split(s).length - 1;
    return {
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      pageH: document.documentElement.scrollHeight,
      h2: [...document.querySelectorAll("h2")].map((e) => e.textContent.trim()),
      hasWhyCustomers: text.includes("Ý tưởng hay không cần người nghĩ ra phải tự thực thi"),
      hasProofStats: text.includes("ý tưởng niêm phong") && text.includes("đấu giá FHE"),
      hasFlow: text.includes("Một luồng duy nhất, từ niêm phong đến mở khoá"),
      hasPrivacyTable: text.includes("Ai xem được gì, khi nào mở") && text.includes("AES-256-GCM"),
      hasRoadmap: text.includes("Từ testnet đến mainnet"),
      hasCta: text.includes("Ý tưởng tiếp theo của bạn đáng giá bao nhiêu?"),
      absentWhyHere: !text.includes("Vì sao ở đây") && !text.includes("Dành cho người sáng tạo"),
      absentLiveStats: !text.includes("Số liệu trực tiếp"),
      absentProtectCol: !text.includes("Cách chúng tôi bảo vệ bạn"),
      absentMarketStory: !text.includes("Một luồng nối liền"),
      losingBidsMentions: count("không bao giờ bị lộ") + count("không lộ"),
      categoryChips: document.querySelectorAll('a[href^="/explore?cat="]').length,
      ideaCards: document.querySelectorAll('a[href^="/idea/"]').length,
    };
  });
  results[name].errors = errors;
  await page.screenshot({ path: `${outDir}/home-merged-${name}.png`, fullPage: true });
  await ctx.close();
}
// i18n smoke: merged keys render (not raw keys) in all 4 languages
results.i18n = {};
for (const lang of ["en", "fr", "zh", "vi"]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto("http://localhost:3223", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.evaluate((l) => localStorage.setItem("idea-lang", l), lang);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2500);
  results.i18n[lang] = await page.evaluate(() => ({
    rawMergedKeys: (document.body.innerText.match(/home\.merged/g) || []).length,
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }));
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(results, null, 1));
