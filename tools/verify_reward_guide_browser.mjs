import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
const { chromium }=createRequire(import.meta.url)("playwright");
const root=new URL("../",import.meta.url);
const fixture=JSON.parse(readFileSync(new URL("tools/fixtures/reward_catalog_v1.json",root),"utf8"));
const payload={ok:true,catalog:fixture,availability:{lastHowlMode:true,lastHowlRewards:true}};
const html=`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#050d14"><script src="/js/player_profile.js"></script><script>
window.calls=[];window.fail=false;window.hold=false;window.release=null;window.warTableOpened=0;
window.Telegram={WebApp:{initDataUnsafe:{user:{id:111}}}};
window.ensureTacticalOpsLoaded=async()=>{};
window.TacticalOps={loadServiceRecord:async()=>({}),open:async()=>{window.warTableOpened++}};
window.Quests={open:async()=>{window.questsOpened=true}};
const payload=${JSON.stringify(payload)};
window.apiPost=async(path,body)=>{
  calls.push({path,body});
  if(path==="/webapp/player/profile")return {ok:true,player:{uid:body.target_uid,name:"Test Howler",level:9,badges:[],loadout:[],social:{}}};
  if(path==="/webapp/reward-catalog/state"){
    if(window.fail)throw Object.assign(new Error("unavailable"),{status:503});
    if(window.hold)await new Promise(r=>{window.release=r});
    return structuredClone(payload);
  }
  throw new Error("unexpected path "+path);
};
PlayerProfile.init({apiPost:window.apiPost,tg:Telegram.WebApp});
</script></body></html>`;
const files=new Set(["/js/player_profile.js","/js/reward_guide_v1.js","/js/reward_catalog_v1.js"]);
const server=createServer((req,res)=>{
  const path=new URL(req.url,"http://localhost").pathname;
  if(path==="/"){res.setHeader("Content-Type","text/html");res.end(html)}
  else if(files.has(path)){res.setHeader("Content-Type","text/javascript");res.end(readFileSync(new URL(path.slice(1),root)))}
  else{res.statusCode=404;res.end()}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true,...(process.env.P3B_CHROMIUM_PATH?{executablePath:process.env.P3B_CHROMIUM_PATH,args:["--no-sandbox"]}:{})});
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:"+server.address().port);
  await page.evaluate(()=>PlayerProfile.open("111",{source:"hub_profile"}));
  await page.getByRole("button",{name:"Explore reward sources"}).click();
  await page.getByRole("button",{name:"Browse sources"}).click();
  await page.getByRole("searchbox").fill("Last Howl");
  await page.locator(".rg-summary").filter({hasText:"Last Howl"}).click();
  await page.locator(".rg-detail").getByText("At least 3 completed waves",{exact:false}).waitFor();
  assert.match(await page.locator(".rg-detail").innerText(),/Best 3 runs count/);
  assert.match(await page.locator(".rg-detail").innerText(),/Weekly:/);
  assert.equal(await page.locator(".rg-panel button").filter({hasText:/claim|buy|roll/i}).count(),0);
  const requests=await page.evaluate(()=>calls.filter(x=>x.path==="/webapp/reward-catalog/state"));
  assert.deepEqual(requests,[{path:"/webapp/reward-catalog/state",body:{}}]);
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844});
    assert.ok(await page.locator(".rg-panel").evaluate(e=>e.scrollWidth<=e.clientWidth+2),"guide overflows "+width);
    if(process.env.P3B_SCREENSHOT && width===390) await page.screenshot({path:process.env.P3B_SCREENSHOT});
  }
  await page.locator(".rg-panel").getByRole("button",{name:"Open War Table",exact:true}).first().click();
  assert.equal(await page.evaluate(()=>warTableOpened),1);
  assert.equal(await page.locator("#playerProfileBack").isVisible(),false);
  await page.evaluate(()=>PlayerProfile.open("222",{source:"howlboard"}));
  assert.equal(await page.getByRole("button",{name:"Explore reward sources"}).count(),0);
  await page.evaluate(()=>{PlayerProfile.close();window.fail=true;return PlayerProfile.open("111",{source:"hub_profile"})});
  await page.getByRole("button",{name:"Explore reward sources"}).click();
  await page.getByText("Reward Guide is temporarily unavailable.",{exact:false}).waitFor();
  await page.evaluate(()=>window.fail=false);
  await page.getByRole("button",{name:"Try again"}).click();
  await page.getByRole("button",{name:"Find a reward"}).waitFor();
  await page.getByRole("button",{name:"Close Reward Guide"}).click();
  await page.evaluate(()=>window.hold=true);
  await page.getByRole("button",{name:"Explore reward sources"}).click();
  await page.waitForFunction(()=>typeof window.release==="function");
  await page.getByRole("button",{name:"Close Reward Guide"}).click();
  await page.evaluate(()=>window.release());
  assert.equal(await page.locator(".rg-panel").count(),0);
  assert.deepEqual(errors,[]);
  console.log("PASS P3-B real Field Record entry, mobile widths 390/320, source/weekly progress, verified navigation, other profile exclusion, retry and stale response");
}finally{await browser.close();await new Promise(r=>server.close(r))}
