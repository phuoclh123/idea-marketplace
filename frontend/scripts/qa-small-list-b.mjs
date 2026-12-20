import { chromium } from "playwright-core";
import fs from "fs";
const exeDir = fs.readdirSync(`${process.env.HOME}/.cache/ms-playwright`).filter(d=>d.startsWith("chromium_headless_shell")).sort().pop();
const browser = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/${exeDir}/chrome-headless-shell-linux64/chrome-headless-shell`, args:["--no-sandbox"] });
const outDir="../screenshots/small-grid-b"; fs.mkdirSync(outDir,{recursive:true});
const base="http://localhost:3221"; const results={};
for (const [name,vp] of [["desktop",{width:1440,height:900}],["mobile",{width:390,height:844}]]) {
  const ctx=await browser.newContext({viewport:vp}); const page=await ctx.newPage();
  await page.route(/bsc-testnet|bnbchain\.org/, async (route) => {
    try {
      const req = route.request();
      const res = await fetch(req.url(), { method: req.method(), headers: { "content-type": "application/json" }, body: req.postData() ?? undefined });
      await route.fulfill({ status: res.status, contentType: "application/json", body: await res.text() });
    } catch { await route.abort(); }
  });
  const errors=[]; page.on("pageerror",e=>errors.push(String(e).slice(0,160)));
  results[name]={};
  for (const view of ["grid-large","grid-small","list"]) {
    await page.goto(base,{waitUntil:"domcontentloaded",timeout:60000});
    await page.evaluate((v)=>{localStorage.setItem("idea-lang","vi");localStorage.setItem("idea-view",v);},view);
    await page.reload({waitUntil:"domcontentloaded"}); await page.waitForTimeout(9000);
    await page.evaluate(()=>{
      const h=[...document.querySelectorAll("h2")].find(e=>e.textContent.includes("nổi bật"));
      if(h){window.scrollTo({top:h.getBoundingClientRect().top+window.scrollY-90,behavior:"instant"});}
    });
    await page.waitForTimeout(800);
    results[name][view]=await page.evaluate(()=>({
      overflowX: document.documentElement.scrollWidth-document.documentElement.clientWidth,
      cards: document.querySelectorAll('article').length,
      rows: document.querySelectorAll('tbody tr').length,
    }));
    await page.screenshot({path:`${outDir}/home-${view}-${name}.png`});
  }
  results[name].errors=errors;
  await ctx.close();
}
await browser.close(); console.log(JSON.stringify(results,null,1));
