import { chromium } from "playwright-core";
import fs from "fs";
const exeDir = fs.readdirSync(`${process.env.HOME}/.cache/ms-playwright`).filter(d=>d.startsWith("chromium_headless_shell")).sort().pop();
const browser = await chromium.launch({ executablePath:`${process.env.HOME}/.cache/ms-playwright/${exeDir}/chrome-headless-shell-linux64/chrome-headless-shell`, args:["--no-sandbox"] });
const out="../screenshots/v3-visibility"; fs.mkdirSync(out,{recursive:true});
const base=process.env.QA_BASE||"http://localhost:3220";
const seller="0x19321175539FDf7cCa0031Ec59f262A55788B71D";
for (const [name,vp] of [["desktop",{width:1440,height:900}],["mobile",{width:390,height:844}]]) {
  const ctx=await browser.newContext({viewport:vp}); const page=await ctx.newPage();
  // sandbox headless has no direct external net: proxy RPC/IPFS via node fetch
  await page.route(/publicnode|bnbchain|coingecko|pinata|ipfs/, async (route) => {
    try { const req=route.request(); const r=await fetch(req.url(),{method:req.method(),headers:{"Content-Type":"application/json"},body:req.postData()||undefined});
      route.fulfill({status:r.status,contentType:r.headers.get("content-type")||"application/json",body:Buffer.from(await r.arrayBuffer())});
    } catch { route.abort(); }
  });
  const errors=[]; page.on("pageerror",e=>errors.push(String(e).slice(0,160)));
  for (const [label,path] of [["explore","/explore"],["seller",`/seller/${seller}`],["track","/track-record"],["detail","/idea/2?v=3"]]) {
    await page.goto(`${base}${path}`,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.body.innerText.includes("V3")&&document.body.innerText.includes("cUSDC"),null,{timeout:90000}).catch(()=>{});
    await page.waitForTimeout(4000);
    console.log(name,label,await page.evaluate(()=>({overflowX:document.documentElement.scrollWidth-document.documentElement.clientWidth,
      v3:(document.body.innerText.match(/V3/g)||[]).length,
      test:document.body.innerText.includes("[TEST]"),
      cusdc:document.body.innerText.includes("cUSDC")})));
    await page.screenshot({path:`${out}/${label}-${name}.png`,fullPage:false});
  }
  console.log(name,"errors",errors);
  await ctx.close();
}
await browser.close();
