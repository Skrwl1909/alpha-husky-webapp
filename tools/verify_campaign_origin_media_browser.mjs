#!/usr/bin/env node
/** Chromium player contract at the real React entry, with a controlled transport. */
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";
import {createServer} from "vite";

const source="/origin-media-qa.tsx";
const entry=`
import React from "react";
import {createRoot} from "react-dom/client";
import {OriginCinematic} from "./tactical-ops-src/ui/OriginCinematic";
import {CAMPAIGN_ORIGIN_BEATS} from "./tactical-ops-src/data/campaignOriginNarrative";
import styles from "./tactical-ops-src/ui/op03Cinematic.css?raw";
import transmission from "./tactical-ops-src/ui/campaignTransmission.css?raw";
document.head.appendChild(Object.assign(document.createElement("style"),{textContent:styles+transmission}));
const root=createRoot(document.getElementById("tacticalOpsRoot"));
window.originPostLog=[];
window.originDone=0;
let nextMount=0;
window.mountScene=(test,sceneId,mode,assets)=>{
  const {title,lines}=CAMPAIGN_ORIGIN_BEATS[sceneId];
  window.apiPost=async (path,body)=>{
    window.originPostLog.push([path,body]);
    switch(test){
      case "locked":return {ok:false,code:"cinematic_unavailable"};
      case "read-during-transfer":if(!body.staticOnly)return new Promise(()=>{});break;
      case "compat":if(!body.staticOnly)throw {status:503};break;
      case "film":
        if(!body.staticOnly)return {ok:true,sceneId,kind:"film",base64:assets.film,posterBase64:assets.poster,
            cues:lines.map((line,i)=>({...line,startMs:i*1100,endMs:(i+1)*1100}))};
        return {ok:true,sceneId,kind:"static",posterBase64:assets.poster};
      case "cue-drift":
        if(!body.staticOnly)return {ok:true,sceneId,kind:"film",base64:assets.film,posterBase64:assets.poster,
            cues:lines.map((line,i)=>({...line,en:i?line.en:"not approved",startMs:i*1100,endMs:(i+1)*1100}))};
        return {ok:true,sceneId,kind:"static",posterBase64:assets.poster};
    }
    return {ok:true,sceneId,kind:"fallback"};
  };
  root.render(<OriginCinematic key={++nextMount} sceneId={sceneId} mode={mode} title={title} lines={lines}
   onDone={()=>{window.originDone++;root.render(null);}}/>);
};
`;
const vite=await createServer({configFile:false,root:process.cwd(),logLevel:"warn",server:{host:"127.0.0.1",port:0},plugins:[{
 name:"campaign-origin-media-qa",
 configureServer(server){server.middlewares.use((req,res,next)=>{
   if(req.url!=="/origin-media-qa")return next();
   res.setHeader("Content-Type","text/html");
   res.end(`<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Origin movie QA</title><main id=tacticalOpsRoot></main><script type=module src="${source}"></script></html>`);
 });},
 resolveId(id){if(id===source)return resolve("origin-media-qa.tsx");},
 load(id){if(id===resolve("origin-media-qa.tsx"))return entry;},
}]});
let browser;
try{
  await vite.listen();
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,headless:true,args:["--no-sandbox"]});
  const page=await browser.newPage({viewport:{width:320,height:568},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${vite.httpServer.address().port}/origin-media-qa`);
  await page.waitForFunction(()=>typeof window.mountScene==="function");
  const mount=async(test,sceneId,mode,assets=null)=>{
    await page.evaluate(({test,sceneId,mode,assets})=>{
      window.originPostLog=[];
      window.mountScene(test,sceneId,mode,assets);
    },{test,sceneId,mode,assets});
    const dialog=page.locator(`[data-origin-cinematic="${sceneId}"]`);
    await dialog.waitFor();
    return dialog;
  };
  const log=()=>page.evaluate(()=>window.originPostLog);
  const post="/webapp/tactical-foundation/campaign/cinematics/media";
  const narrow=async dialog=>{
    for(const width of [320,360,390,430]){
      await page.setViewportSize({width,height:width<=360?568:844});
      assert.ok(await dialog.evaluate(el=>{
        const bounds=el.getBoundingClientRect();
        return bounds.left>=0&&bounds.right<=innerWidth+1&&el.clientWidth+1>=el.scrollWidth;
      }),`Overflow at ${width}px`);
    }
  };
  await page.keyboard.press("Tab");
  let dialog=await mount("locked","O2-06","archive");
  await dialog.getByText("Scene unavailable.",{exact:false}).waitFor();
  assert.equal(await dialog.getByRole("heading").innerText(),"Campaign scene");
  assert.equal(await dialog.locator("img,video,[data-campaign-transmission]").count(),0);
  await dialog.getByRole("button",{name:"Close scene"}).click();
  await dialog.waitFor({state:"detached"});
  dialog=await mount("read-during-transfer","O1-00","first");
  assert.equal(await dialog.evaluate(el=>el.contains(document.activeElement)),true);
  await dialog.getByRole("button",{name:"Read instead"}).click();
  await dialog.getByText("Howler, do you read me?",{exact:true}).waitFor();
  assert.deepEqual(await log(),[[post,{sceneId:"O1-00",mode:"first"}],[post,{sceneId:"O1-00",mode:"first",staticOnly:true}]]);
  await narrow(dialog);
  await dialog.getByRole("button",{name:"Next",exact:true}).click();
  await dialog.getByText("I copy.",{exact:true}).waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({state:"detached"});
  await page.emulateMedia({reducedMotion:"reduce"});
  dialog=await mount("fallback","O2-06","archive");
  await dialog.getByText("Guardian down.",{exact:true}).waitFor();
  assert.deepEqual(await log(),[[post,{sceneId:"O2-06",mode:"archive",staticOnly:true}]]);
  await dialog.getByRole("button",{name:"Close scene"}).click();
  await page.emulateMedia({reducedMotion:"no-preference"});
  dialog=await mount("compat","O2-06","archive");
  await dialog.getByText("Guardian down.",{exact:true}).waitFor();
  assert.deepEqual(await log(),[[post,{sceneId:"O2-06",mode:"archive"}],[post,{sceneId:"O2-06",mode:"archive",staticOnly:true}]]);
  await dialog.getByRole("button",{name:"Close scene"}).click();
  const fixture=process.env.C1_CINEMATIC_SOURCE;
  if(fixture){
    // Exact previously approved OP03 bytes solely as a decoder fixture; no
    // Origin movie is manufactured, substituted in the app, or published.
    const assets={
      film:(await readFile(resolve(fixture,"03_Dead_Air.mp4"))).toString("base64"),
      poster:(await readFile(resolve(fixture,"03_Dead_Air_poster.jpg"))).toString("base64"),
    };
    dialog=await mount("cue-drift","O1-00","archive",assets);
    await dialog.getByText("Howler, do you read me?",{exact:true}).waitFor();
    assert.equal(await dialog.locator("video").count(),0);
    assert.deepEqual(await log(),[[post,{sceneId:"O1-00",mode:"archive"}],[post,{sceneId:"O1-00",mode:"archive",staticOnly:true}]]);
    await dialog.getByRole("button",{name:"Close scene"}).click();
    dialog=await mount("film","O1-00","archive",assets);
    await dialog.locator("video").waitFor();
    await page.waitForFunction(()=>document.querySelector("video")?.currentTime>.22);
    await dialog.getByRole("button",{name:"Captions"}).click();
    assert.equal(await dialog.locator(".c1v-film-caption").count(),0);
    await dialog.getByRole("button",{name:"Sound"}).click();
    assert.equal(await dialog.locator("video").evaluate(v=>v.muted),false);
    await dialog.getByRole("button",{name:"Read instead"}).click();
    await dialog.getByText("Howler, do you read me?",{exact:true}).waitFor();
    assert.equal(await dialog.locator("video").count(),0);
    assert.deepEqual(await log(),[[post,{sceneId:"O1-00",mode:"archive"}]]);
    await dialog.getByRole("button",{name:"Close scene"}).click();
  }
  assert.deepEqual(errors,[]);
  console.log(`PASS Campaign Origin media: auth denial does not disclose title, art or dialogue; no overflow at 320/360/390/430px; Read instead, Escape, reduced motion, retry ${fixture?"+ real fixture decoding, cue locking, caption and sound controls":"(film owner assets pending)"}.`);
} finally{await browser?.close();await vite.close();}
