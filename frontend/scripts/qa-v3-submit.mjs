import { chromium } from "playwright-core";
import fs from "fs";
const exeDir = fs.readdirSync(`${process.env.HOME}/.cache/ms-playwright`).filter(d=>d.startsWith("chromium_headless_shell")).sort().pop();
const browser = await chromium.launch({ executablePath:`${process.env.HOME}/.cache/ms-playwright/${exeDir}/chrome-headless-shell-linux64/chrome-headless-shell`, args:["--no-sandbox"] });
const out="../screenshots/v3-submit"; fs.mkdirSync(out,{recursive:true});
const base="http://localhost:3219";
for (const [name,vp] of [["desktop",{width:1440,height:900}],["mobile",{width:390,height:844}]]) {
  const ctx=await browser.newContext({viewport:vp}); const page=await ctx.newPage();
  const errors=[]; page.on("pageerror",e=>errors.push(String(e).slice(0,160)));
  await page.goto(`${base}/track-record`,{waitUntil:"domcontentloaded"}); await page.waitForTimeout(1500);
  console.log(name,"track",await page.evaluate(()=>({overflowX:document.documentElement.scrollWidth-document.documentElement.clientWidth,rows:document.querySelectorAll("tbody tr").length,hasTs:document.body.innerText.includes("2026-12-23 01:07:38")})));
  await page.screenshot({path:`${out}/track-${name}.png`,fullPage:true});
  await page.goto(`${base}/submit`,{waitUntil:"domcontentloaded"}); await page.waitForTimeout(2000);
  // jump to last step via step buttons if present: click through next buttons by text
  for(let i=0;i<6;i++){ const btn=page.locator("button").filter({hasText:/Next|Tiếp|Suivant|下一步/}).last(); if(await btn.count()===0) break; await btn.click().catch(()=>{}); await page.waitForTimeout(600); }
  console.log(name,"submit",await page.evaluate(()=>({overflowX:document.documentElement.scrollWidth-document.documentElement.clientWidth,v3:document.body.innerText.includes("cUSDC"),toggle:!!document.querySelector('[role="radiogroup"]')})));
  await page.screenshot({path:`${out}/submit-${name}.png`,fullPage:true});
  console.log(name,"errors",errors);
  await ctx.close();
}
// step-4 settlement toggle QA
{
  const ctx=await browser.newContext({viewport:{width:390,height:844}}); const page=await ctx.newPage();
  await page.goto(`${base}/submit`,{waitUntil:"domcontentloaded"}); await page.waitForTimeout(1500);
  await page.locator('[role="radio"]').first().click();
  const fill=async(id,v)=>{await page.fill(`#submit-field-${id}`,v);};
  await fill("title","QA idea title"); await fill("hook","A safe public hook for QA testing purposes"); await fill("problem","A real problem statement for QA testing"); await fill("targetUsers","QA testers everywhere");
  await page.locator("button").filter({hasText:"Continue"}).last().click(); await page.waitForTimeout(500);
  await fill("solution","A solution description for QA testing purposes");
  await page.locator("button").filter({hasText:"Continue"}).last().click(); await page.waitForTimeout(500);
  await fill("businessModel","Subscription model for QA");
  await page.locator("button").filter({hasText:"Continue"}).last().click(); await page.waitForTimeout(500);
  await page.locator("button").filter({hasText:"Continue"}).last().click(); await page.waitForTimeout(800);
  console.log("step4",await page.evaluate(()=>({overflowX:document.documentElement.scrollWidth-document.documentElement.clientWidth,v3:document.body.innerText.includes("V3 · Confidential cUSDC"),cusdc:document.body.innerText.includes("cUSDC"),fee0:document.body.innerText.includes("no listing fee")})));
  await page.screenshot({path:`${out}/submit-step4-mobile.png`,fullPage:true});
  await ctx.close();
}

await browser.close();
