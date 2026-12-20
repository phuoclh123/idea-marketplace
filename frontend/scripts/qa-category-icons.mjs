import { chromium } from "playwright-core";
import fs from "fs";
const exeDir = fs.readdirSync(`${process.env.HOME}/.cache/ms-playwright`).filter(d=>d.startsWith("chromium_headless_shell")).sort().pop();
const browser = await chromium.launch({ executablePath: `${process.env.HOME}/.cache/ms-playwright/${exeDir}/chrome-headless-shell-linux64/chrome-headless-shell`, args:["--no-sandbox"] });
const outDir="../screenshots/category-icons"; fs.mkdirSync(outDir,{recursive:true});
const base="http://localhost:3219"; const results={};
for (const [name,vp] of [["desktop",{width:1440,height:900}],["mobile",{width:390,height:844}]]) {
  const ctx=await browser.newContext({viewport:vp}); const page=await ctx.newPage();
  const errors=[]; page.on("pageerror",e=>errors.push(String(e).slice(0,160)));
  await page.goto(base,{waitUntil:"domcontentloaded",timeout:60000});
  await page.evaluate(()=>localStorage.setItem("idea-lang","vi"));
  await page.reload({waitUntil:"domcontentloaded"}); await page.waitForTimeout(2500);
  // scroll to categories heading
  const found = await page.evaluate(()=>{
    const h=[...document.querySelectorAll("h2")].find(e=>e.textContent.includes("danh mục"));
    if(h){h.scrollIntoView({block:"start"}); window.scrollBy(0,-90);} return !!h;
  });
  await page.waitForTimeout(1200);
  if(name==="desktop"){
    const tile=page.locator('a[href="/explore?cat=2"]'); await tile.hover(); await page.waitForTimeout(500);
  }
  results[name]=await page.evaluate(()=>({
    overflowX: document.documentElement.scrollWidth-document.documentElement.clientWidth,
    tiles: document.querySelectorAll('a[href^="/explore?cat="]').length,
    gradients: document.querySelectorAll('a[href^="/explore?cat="] svg linearGradient').length,
  }));
  results[name].found=found; results[name].errors=errors;
  await page.screenshot({path:`${outDir}/categories-${name}.png`});
  await ctx.close();
}
await browser.close(); console.log(JSON.stringify(results,null,1));
