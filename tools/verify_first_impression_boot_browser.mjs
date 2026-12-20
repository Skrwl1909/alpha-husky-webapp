/** Open the actual Telegram shell with disposable signed-session and HTTP fixtures. */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve, extname } from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
const base = process.argv.includes("--baseline");
const host = "app.alphahusky.win";
const mime={".html":"text/html",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".png":"image/png",".svg":"image/svg+xml",".json":"application/json",".woff2":"font/woff2"};
const cors={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"POST,OPTIONS"};
const wait = ms => new Promise(r=>setTimeout(r,ms));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
try {
for (const width of (base ? [320] : [320,390,430])) {
  const ctx = await browser.newContext({viewport:{width,height:844},isMobile:true,hasTouch:true});
  let failed = width===430, requests=0, changed=false, oldState=false;
  let releaseProfile; const delayedProfile=new Promise(r=>{releaseProfile=r;});
  let releaseState; const delayedState=new Promise(r=>{releaseState=r;});
  await ctx.addInitScript(() => {
    window.Telegram={WebApp:{initData:"signed-test-only-first-impression", initDataUnsafe:{user:{id:111}},
      ready(){},expand(){},BackButton:{show(){},hide(){},onClick(){}}}};
  });
  await ctx.route("**/*",async route=>{
    const req=route.request(), u=new URL(req.url()), path=u.pathname;
    if(u.hostname==="api.alphahusky.win"){
      if(req.method()==="OPTIONS") return route.fulfill({status:204,headers:cors});
      if(path==="/webapp/profile"){
        requests++;
        const alt=(req.headers().authorization||"").includes("alternate");
        if(failed) return route.fulfill({status:503,json:{ok:false},headers:cors});
        if(width===320) await delayedProfile;
        if(changed&&!alt) await wait(100);
        return route.fulfill({json:{ok:true,profile:{nickname:alt?"Northwatch":"Frostwatch",level:alt?11:27,
          skin:alt?null:{key:"frostborn",img:"/assets/skins/frostborn_skin.webp"}}},headers:cors});
      }
      if(path==="/webapp/state"){
        const alt=(req.headers().authorization||"").includes("alternate");
        if(width===390 && !alt){oldState=true;await delayedState;}
        return route.fulfill({json:{ok:true,stats:{bones:alt?8:730},profile:{nickname:"STALE STATE"}},
          headers:cors});
      }
      const data=path==="/webapp/tutorial/state"?{first_signal:{eligible:false,state:"COMPLETED"}}:{};
      return route.fulfill({json:{ok:true,data},headers:cors});
    }
    if(u.hostname!==host) return route.abort();
    if(path==="/assets/skins/frostborn_skin.webp" && width===320 && !base) await wait(250);
    const f=path==="/"?"index.html":path.slice(1);
    if (!resolve(f).startsWith(resolve(".")+"/") || !existsSync(f)) return route.fulfill({status:404});
    const body=base&&f==="index.html"?execFileSync("git",["show","a820d5ec:index.html"]):readFileSync(f);
    return route.fulfill({body,contentType:mime[extname(f)]||"application/octet-stream"});
  });
  const page=await ctx.newPage(); const errors=[];page.on("pageerror",e=>errors.push(e.message));
  const t=performance.now();
  await page.goto("https://"+host+"/",{waitUntil:"domcontentloaded"});
  if (width===320) {
    await wait(3550);
    if(base){
      assert(!await page.locator(".ah-boot-screen").isVisible());
      assert.equal(await page.locator("#heroLevel").textContent(),"Lv.1");
      console.log("BASELINE: exposes Lv.1 and default skin before delayed profile");
      releaseProfile();releaseState();await ctx.close();continue;
    }
    assert(await page.locator(".ah-boot-screen").isVisible());
    assert(!await page.locator("#player-skin").isVisible());
    releaseProfile();
  }
  if(width===430){
    await page.getByRole("button",{name:"Retry connection"}).waitFor({timeout:12000});
    assert(!await page.locator("#player-skin").isVisible());
    failed=false;
    await page.getByRole("button",{name:"Retry connection"}).click();
  }
  await page.waitForFunction(()=>document.documentElement.classList.contains("ah-boot-ready"),null,{timeout:12000});
  assert.equal(await page.locator("#heroLevel").textContent(),"Lv.27");
  assert.equal(await page.locator("#player-skin").getAttribute("src"),"/assets/skins/frostborn_skin.webp");
  assert(await page.locator("#player-skin").evaluate(n=>n.complete&&n.naturalWidth>0));
  assert.equal(await page.locator("#app").getAttribute("inert"),null);
  console.log("PASS",width,"canonical art and level, usable shell after",Math.round(performance.now()-t),"ms","profile requests",requests);
  if(width===390){
    await page.waitForFunction(()=>window.__ahLastProfilePayload?.nickname==="Frostwatch");
    for(let i=0;i<40&&!oldState;i++)await wait(25);
    assert(oldState,"optional read was started only after boot became usable");
    assert(!((await page.locator("#factionMeta").textContent())||"").includes("730"));
    changed=true;
    await page.evaluate(()=>{
      window.__ahAlphaAccountSession={sessionToken:"isolated-alternate"};
      window.dispatchEvent(new Event("ah:browser-guest-ready"));
    });
    await page.waitForFunction(()=>window.__ahLastProfilePayload?.nickname==="Northwatch" &&
      document.documentElement.classList.contains("ah-boot-ready"));
    releaseState();await wait(300);
    assert.equal(await page.locator("#heroLevel").textContent(),"Lv.11");
    assert(!((await page.locator("#factionMeta").textContent())||"").includes("730"));
    console.log("PASS stale account profile/state cannot replace current profile");
  } else releaseState();
  if(width===320){
    await page.reload({waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>document.documentElement.classList.contains("ah-boot-ready"),null,{timeout:10000});
    assert.equal(await page.locator("#heroLevel").textContent(),"Lv.27");
    console.log("PASS no warm-start skip before canonical identity");
  }
  assert(!errors.some(e=>/capturePlayerScope|startPlayerBoot|PROFILE|Unexpected token/.test(e)),JSON.stringify(errors));
  await ctx.close();
}
} finally {await browser.close();}
