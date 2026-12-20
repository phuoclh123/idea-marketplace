import { chromium } from "playwright-core";
import fs from "fs";
const exeDir = fs.readdirSync(`${process.env.HOME}/.cache/ms-playwright`).filter(d=>d.startsWith("chromium_headless_shell")).sort().pop();
const browser = await chromium.launch({ executablePath:`${process.env.HOME}/.cache/ms-playwright/${exeDir}/chrome-headless-shell-linux64/chrome-headless-shell`, args:["--no-sandbox"] });
fs.mkdirSync("../screenshots/mainnet",{recursive:true});
for (const [route,name] of [["/trust","trust"],["/judge","judge"]]) {
 for (const [vn,vp] of [["desktop",{width:1440,height:900}],["mobile",{width:390,height:844}]]) {
  const ctx=await browser.newContext({viewport:vp}); const page=await ctx.newPage(); const errors=[];
  page.on("pageerror",e=>errors.push(String(e).slice(0,120)));
  await page.goto(`http://localhost:3213${route}`,{waitUntil:"domcontentloaded",timeout:60000});
  await page.waitForTimeout(2000);
  await page.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=700){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,200));}});
  await page.waitForTimeout(600);
  const r=await page.evaluate(()=>({overflowX:document.documentElement.scrollWidth-document.documentElement.clientWidth,
    hasTable:document.body.innerText.includes("2,717,984"), hasBid:document.body.innerText.includes("489,542"),
    hasRoad:document.body.innerText.includes("PINATA_JWT")}));
  console.log(name,vn,JSON.stringify(r),"errors",errors.length);
  await page.screenshot({path:`../screenshots/mainnet/${name}-${vn}.png`,fullPage:true});
  await ctx.close();
 }
 // VI check
 const ctx=await browser.newContext({viewport:{width:390,height:844}}); const page=await ctx.newPage();
 await page.goto(`http://localhost:3213${route}`,{waitUntil:"domcontentloaded"}); await page.waitForTimeout(1200);
 await page.evaluate(()=>localStorage.setItem("idea-lang","vi")); await page.reload({waitUntil:"domcontentloaded"}); await page.waitForTimeout(1500);
 console.log(name,"vi",await page.evaluate(()=>document.body.innerText.includes("Mức sẵn sàng mainnet")), await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth));
 await ctx.close();
}
await browser.close();
