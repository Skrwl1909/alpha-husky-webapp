/** Real playback with exact OP03 assets, through a throttled fixture HTTP endpoint.
 * This is a player regression; the server's authorization is tested separately.
 */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {join} from "node:path";
import {createServer} from "vite";
import {chromium} from "playwright";

const mediaRoot=process.env.C1_CINEMATIC_SOURCE;
assert.ok(mediaRoot,"Set C1_CINEMATIC_SOURCE to the folder holding the four approved original files");
const files={
  arrival:["01_Cold_Approach.mp4","13b86375a88f6219f4d9cc08176253cc47af2f73b811caf30c9c96b33df0a19c"],
  record:["02_Unverified_Record.mp4","8f1497e9ef6df4f9c68ebfb2a344c1564bc944cb0dae56148bf6c22482dec291"],
  "dead-air":["03_Dead_Air.mp4","6ce80a06e79123bea3b1dd70569edc44f0737a4cf1fda27891a3b87006d7a74a"],
  poster:["03_Dead_Air_poster.jpg","1bdf46a9f6a294c6406c3c7db981c6b0dd11fb67038e5fe5ab77926e2049f6af"],
};
const bytes=Object.fromEntries(Object.entries(files).map(([id,[file,sha]])=>{
 const b=readFileSync(join(mediaRoot,file));assert.equal(createHash("sha256").update(b).digest("hex"),sha);return [id,b.toString("base64")];
}));
const cues=[
 {startMs:1100,endMs:3200,speaker:"HOWLER",en:"Terminal in sight."},
 {startMs:3900,endMs:7650,speaker:"COMMS",en:"Check it yourself. We need proof, not another lead."}
];
const transferred=[];
const fixture=`import React from "react";
import {createRoot} from "react-dom/client";
import {OP03Cinematic} from "/tactical-ops-src/ui/OP03Cinematic.tsx";
window.apiPost=async(path,body)=>{
 const response=await fetch(path+"?test="+new URLSearchParams(location.search).get("test"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const data=await response.json();if(!response.ok)throw {status:response.status,data};return data;
};
const root=createRoot(document.querySelector("#root"));
function render(){
 const scene=new URLSearchParams(location.search).get("scene");
 root.render(React.createElement(OP03Cinematic,{scene,onDismiss:()=>root.render(React.createElement("p",{},"Dismissed"))}));
}
document.querySelector("button").onclick=render;`;
const html='<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body><button>Open test scene</button><main id="root"></main><script type="module" src="/__op03_slow_fixture.js"></script>';
const srv=await createServer({server:{host:"127.0.0.1",port:0},plugins:[{
 name:"op03-slow-fixture",
 resolveId(id){if(id==="/__op03_slow_fixture.js")return id;},
 load(id){if(id==="/__op03_slow_fixture.js")return fixture;},
 configureServer(server){
  server.middlewares.use(async(req,res,next)=>{
   const url=new URL(req.url,"http://localhost");
   if(url.pathname==="/__op03_slow"){
    res.setHeader("Content-Type","text/html");return res.end(await server.transformIndexHtml(url.pathname,html));
   }
   if(url.pathname!=="/webapp/tactical-foundation/campaign/cinematics/media")return next();
   const chunks=[];
   for await(const chunk of req)chunks.push(chunk);
   const body=JSON.parse(Buffer.concat(chunks).toString());
   const id=url.searchParams.get("test");
   transferred.push({id,method:req.method,path:url.pathname,body});
   if(id==="stalled"&&!body.staticOnly){return;}
   const error=id==="failed"&&!body.staticOnly;
   const data=Buffer.from(JSON.stringify(error?{ok:false,code:"cinematic_media_unavailable"}:{
    ok:true,sceneId:body.sceneId,mimeType:"video/mp4",
    ...(body.staticOnly?{}:{base64:bytes[body.sceneId]}),
    ...(body.sceneId==="dead-air"?{posterBase64:bytes.poster,cues}:{})
   }));
   res.writeHead(error?503:200,{"Content-Type":"application/json","Content-Length":data.length,"Cache-Control":"no-store"});
   // 200 kB/s (1.6 Mbps) plus 150 ms initial latency. This is a real slow
   // response, not a route.fulfill delay after the body has already downloaded.
   let offset=0,timer;
   const send=()=>{if(res.destroyed)return;
    res.write(data.subarray(offset,offset+=20_000));
    if(offset>=data.length)res.end();else timer=setTimeout(send,100);
   };
   timer=setTimeout(send,150);
   res.once("close",()=>clearTimeout(timer));
  });
 }
}]});
await srv.listen();
const base=`http://127.0.0.1:${srv.httpServer.address().port}`;
const browser=await chromium.launch({...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{}),args:["--no-sandbox"]});
const calls=id=>transferred.filter(x=>x.id===id).map(x=>x.body);
async function scenario(id,scene,exercise,reducedMotion="no-preference"){
 const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},reducedMotion});
 try{
  await page.goto(`${base}/__op03_slow?scene=${scene}&test=${id}`);
  const start=Date.now();
  await page.getByRole("button",{name:"Open test scene"}).click();
  await exercise(page,start);
 }finally{await page.close();}
}
const caption=(page,copy)=>page.locator("[data-op03-caption]").filter({hasText:copy});
try{
 await Promise.all([
  ...Object.keys(files).filter(id=>id!=="poster").map(scene=>scenario(scene,scene,async(page,start)=>{
   await page.getByText("Downloading scene…").waitFor();
   await page.waitForFunction(()=>{const v=document.querySelector("video");return v?.videoWidth>0&&v.currentTime>0.1;},{},{timeout:20_000});
   const ms=Date.now()-start;
   assert.ok(ms>6000,`${scene} did not exercise the original timeout; ${ms} ms`);
   assert.deepEqual(calls(scene),[{sceneId:scene}]);
   assert.equal(await page.locator("video").evaluate(v=>v.muted&&v.playsInline),true);
   if(scene==="dead-air"){
    await caption(page,"Terminal in sight.").waitFor();
    await page.getByRole("button",{name:"Captions",exact:true}).click();
    assert.equal(await page.locator("[data-op03-caption]").count(),0);
    await page.getByRole("button",{name:"Sound",exact:true}).click();
    assert.equal(await page.locator("video").evaluate(v=>v.muted),false);
   }
   await page.getByRole("button",{name:"Skip scene"}).click();
   await page.getByText("Dismissed",{exact:true}).waitFor();
   console.log(`PLAY ${scene} ${ms} ms`);
  })),
  scenario("reduced","dead-air",async page=>{
   await page.locator(".c1v-film-read p").filter({hasText:"Terminal in sight."}).waitFor();
   assert.equal(await page.locator("video").count(),0);
   assert.deepEqual(calls("reduced"),[{sceneId:"dead-air",staticOnly:true}]);
  },"reduce"),
  scenario("early-read","dead-air",async page=>{
   await page.getByText("Downloading scene…").waitFor();
   await page.getByRole("button",{name:"Read instead"}).click();
   await page.locator(".c1v-film-read p").filter({hasText:"Terminal in sight."}).waitFor();
   assert.equal(await page.locator("video").count(),0);
   assert.deepEqual(calls("early-read"),[{sceneId:"dead-air"},{sceneId:"dead-air",staticOnly:true}]);
  }),
  scenario("early-skip","arrival",async page=>{
   await page.getByText("Downloading scene…").waitFor();
   await page.getByRole("button",{name:"Skip scene"}).click();
   await page.getByText("Dismissed",{exact:true}).waitFor();
   assert.equal(await page.locator("video").count(),0);
   assert.deepEqual(calls("early-skip"),[{sceneId:"arrival"}]);
  }),
  scenario("failed","dead-air",async page=>{
   await page.getByText("Video unavailable. Try the static scene instead.").waitFor();
   await page.locator(".c1v-film-read p").filter({hasText:"Terminal in sight."}).waitFor();
   assert.deepEqual(calls("failed"),[{sceneId:"dead-air"},{sceneId:"dead-air",staticOnly:true}]);
  }),
  scenario("stalled","dead-air",async(page,start)=>{
   await page.getByText("Video download timed out. Try the static scene instead.").waitFor({timeout:34_000});
   await page.locator(".c1v-film-read p").filter({hasText:"Terminal in sight."}).waitFor();
   assert.deepEqual(calls("stalled"),[{sceneId:"dead-air"},{sceneId:"dead-air",staticOnly:true}]);
   console.log(`STALL recovered as poster/captions at ${Date.now()-start} ms`);
  }),
 ]);
 assert.ok(transferred.every(r=>r.method==="POST"&&r.path==="/webapp/tactical-foundation/campaign/cinematics/media"));
 console.log("PASS slow mobile protected-film player: 3 real videos, captions, sound, skip, errors, static-only and delayed fallback");
}finally{await browser.close();await srv.close();}
