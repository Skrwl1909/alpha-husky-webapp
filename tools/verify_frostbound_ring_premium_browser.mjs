/** Matched screenshots and display/contract checks. Real renderer, isolated local
 * wire fixtures, never a production battle or a test of paid settlement. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createServer} from "node:http";
import {mkdir,readFile} from "node:fs/promises";
import {join,extname} from "node:path";
import {chromium} from "playwright";

const pre=process.env.FROSTBOUND_BASELINE || "63a8b8539dd45988258ddc749846317c1fb404cd";
const files=Object.fromEntries(["js/arena.js","css/pet_arena.css"].map(p=>[p,execFileSync("git",["show",pre+":"+p])]));
const shots=process.env.FROSTBOUND_CAPTURE;
const html=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;font-family:system-ui,sans-serif;background:#101923}</style>
<button id="start">Open Arena</button>
<script src="/js/player_identity_art.js"></script><script src="/js/player_appearance.js"></script>
<script src="/js/pet_sprite.js"></script><script src="/js/arena.js"></script>
<script>
if(new URL(location).searchParams.has("lite"))document.documentElement.classList.add("ah-perf-lite");
Arena.init({apiPost:async(path,body)=>{
 const res=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body??{})});
 const data=await res.json();
 if(!res.ok)throw Object.assign(new Error(data.reason||"fixture error"),{status:res.status,data});
 return data;
}});
document.querySelector('#start').onclick=()=>Arena.open();
</script>`;
const mime={".js":"application/javascript",".css":"text/css",".webp":"image/webp",".svg":"image/svg+xml",".png":"image/png"};
const allowed=/^\/(?:js\/(?:arena|pet_sprite|player_appearance|player_identity_art)\.js|css\/pet_arena[\w_]*\.css|assets\/player_identity\/[\w./-]+|images\/(?:arena_ranking|pet_arena|pet_progression|pet_motion)\/[\w./-]+)$/;
const server=createServer(async (req,res)=>{
  const path=new URL(req.url,"http://localhost").pathname;
  if(path==="/")return res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(html);
  if(!allowed.test(path)||path.includes(".."))return res.writeHead(404).end();
  try {
    const p=path.slice(1);
    let content;
    if(new URL(req.headers.referer??"http://localhost").searchParams.has("before")&&files[p])content=files[p];
    else content=await readFile(join(".",p));
    res.writeHead(200,{"Content-Type":mime[extname(path)]||"application/octet-stream","Content-Length":content.length}).end(content);
  }catch{res.writeHead(404).end();}
});
await new Promise(done=>server.listen(0,"127.0.0.1",done));
const base="http://127.0.0.1:"+server.address().port;
const owned={id:"ash",species:"husky_alpha",name:"Ash of the Ring",level:10,archetype:"feral",
  stats:{str:15,agi:12,def:14,vit:17},icon:base+"/images/pet_progression/v1/husky_alpha.webp"};
const ice={species:"icywolf_alpha",level:10,archetype:"mystic",maxHp:84,stats:{}};
const rankedSelector="a".repeat(96), rival="b".repeat(32), revision="c".repeat(32);
const win="1".repeat(32), loss="2".repeat(32), draw="3".repeat(32), defense="4".repeat(32);
const avatar={skinKey:"frostborn"};
const row=(position,name,extra={})=>({name,position,points:660-position,wins:32,losses:8,you:false,...extra});
const rankings=[row(1,"@FrozenRival",{challengeSelector:rankedSelector,ownerIdentity:avatar,companion:{species:"icywolf_alpha",level:10}}),
  row(2,"@CitadelSentinelWithALongName",{ownerIdentity:{skinKey:"default"},companion:{species:"husky_alpha",level:10}}),
  row(3,"@RidgeWatcher",{ownerIdentity:{skinKey:"iron_howler"},companion:{species:"icywolf",level:9}}),row(4,"@PackFriend")];
const model={ok:true,pets:[owned],passives:[{key:"blood_rage",name:"Blood Rage",level:2,maxLevel:10,
  currentEffect:"Existing server effect",nextEffect:"Server preview for Lv 3",cost:{runeDust:4,moonstoneOrb:1},canUpgrade:true}],
  resources:{runeDust:7,moonstoneOrb:2},selectedPetId:"ash",equippedPetId:"ash",waitingCount:0,
  rank:{name:"Scout",points:342,wins:14,losses:5},available:true,rankingAvailable:true,freeLeft:2,canQueue:true};
const history=[{battle:win,role:"attack",unranked:false,winner:"attacker"},
  {battle:loss,role:"defense",unranked:false,winner:"attacker"},
  {battle:draw,role:"attack",unranked:false,winner:"draw"},
  {battle:defense,role:"defense",unranked:true,winner:"defender"}];
const cap=()=>({available:true,ticket:"f".repeat(80),expiresAt:Math.floor(Date.now()/1000)+90});
const replay=(id)=>({ok:true,battle:id,role:id===loss?"defense":"attack",unranked:false,rankChange:{status:"confirmed",delta:id===loss?-4:id===draw?0:12,pointsAfter:id===loss?338:id===draw?342:354},
  ...(id===win?{reward:{status:"confirmed",petXp:25,shards:1,shardSlot:"armor"}}:{}),
  result:{reason:id===draw?"timeout":"ko",winner:id===draw?"draw":"attacker",
    combatants:{attacker:{species:"husky_alpha",archetype:"feral",maxHp:100,level:10},defender:ice},
    steps:[{who:"player",dmg:id===draw?0:84,playerHp:100,enemyHp:id===draw?84:0,playerHpMax:100,enemyHpMax:84}]}});
let browser;
try{
  browser=await chromium.launch({args:["--no-sandbox"],executablePath:process.env.CHROMIUM_EXECUTABLE});
  if(shots)await mkdir(shots,{recursive:true});
  const summary=[];
  for(const lite of [true,false]) for(const width of [320,390,430]){
    let baselineContract=null, baselineLobbyBytes=null;
    for(const version of ["before","after"]){
      const reduce=width===390;
      const page=await browser.newPage({viewport:{width,height:812},hasTouch:true,isMobile:true,reducedMotion:reduce?"reduce":"no-preference"});
      page.setDefaultTimeout(7500);
      const writes=[], wire=[], errors=[], newBytes=new Map(), imageResponses=new Map(), kitByStage={}, imageByStage={};
      page.on("pageerror", e=>errors.push(e.message));
      page.on("response",r=>{
        const path = new URL(r.url()).pathname;
        const size = Number(r.headers()["content-length"]);
        if(r.status()!==200 || !size || !/\.(?:webp|png|svg|jpe?g)$/i.test(path))return;
        imageResponses.set(path,size);
        if(path.includes("/frostbound-v1/"))newBytes.set(path,size);
      });
      await page.route("**/*",async r=>{
        const url=new URL(r.request().url());
        if(url.origin!==base)return r.abort();
        if(!url.pathname.startsWith("/webapp/pet-arena/"))return r.continue();
        const action=url.pathname.split("/").slice(3).join("/");
        const body=r.request().postDataJSON()||{};
        wire.push({action,body});
        const reply=json=>r.fulfill({json});
        switch(action){
          case "state": return reply(model);
          case "async/defense": return reply({ok:true,mode:"automatic",defense:{...ice,available:true}});
          case "ranking": return reply({ok:true,rows:rankings,self:{...row(7,"@You"),you:true,points:342,wins:14,losses:5}});
          case "async/history": return reply({ok:true,history});
          case "async/discover": return reply({ok:true,rivals:[{...ice,rival,revision,ownerIdentity:avatar}],nextCursor:null});
          case "async/preview": return reply({ok:true,...ice,rival,revision,ownerIdentity:avatar,attackerRevision:"e".repeat(64),ranked:cap()});
          case "async/replay": return reply(replay(body.battle));
          default: writes.push(action); return r.fulfill({status:400,json:{ok:false,reason:"not allowed from preview flow"}});
        }
      });
      const query=[version==="before"?"before=1":"",lite?"lite=1":""].filter(Boolean).join("&");
      await page.goto(base+"/?"+query);
      const dialog=page.getByRole("dialog",{name:"Pet Arena"});
      const click=name=>dialog.getByRole("button",{name,exact:true}).click();
      const capture=async name=>{
        await page.waitForLoadState("networkidle");
        await page.evaluate(async()=>{await Promise.all([...document.images].filter(i=>i.complete&&i.naturalWidth).map(i=>i.decode().catch(()=>{})));});
        const scroll=dialog.locator("[data-pa-scroll]");
        assert(await scroll.evaluate(el=>el.scrollWidth<=el.clientWidth+1),`${width}px horizontal overflow in ${name}`);
        for(const link of await dialog.locator(".pa-tabs button:visible").all()){
          const b=await link.boundingBox(); assert(b.width>=44&&b.height>=44,`tab touch target ${JSON.stringify(b)}`);
        }
        if(version==="after" && name==="battle"){
          const ranking=dialog.locator('.pa-tabs [data-pa-tab="ranking"] > span');
          assert(await ranking.evaluate(node=>{
            const range=document.createRange(); range.selectNodeContents(node);
            return range.getClientRects().length===1 && node.getBoundingClientRect().width<=node.parentElement.clientWidth;
          }),`Leaderboard label fragmented at ${width}px`);
        }
        if(version==="after" && name==="leaderboard"){
          const stages=await dialog.locator(".pa-podium-slot:has([data-pa-podium-art])").evaluateAll(nodes=>nodes.map(node=>{
            const art=node.querySelector("[data-pa-podium-art] img").getBoundingClientRect();
            const owner=node.querySelector(".pa-owner-avatar").getBoundingClientRect();
            const score=node.querySelector(".pa-rank-points").getBoundingClientRect();
            return {artHeight:art.height, ownerHeight:owner.height, artBelowScore:art.bottom>score.top, scoreWidth:score.width, slotWidth:node.clientWidth};
          }));
          assert.equal(stages.length,3);
          assert(stages.every(x=>x.artHeight>x.ownerHeight*2 && !x.artBelowScore && x.scoreWidth<=x.slotWidth),"companion must dominate without covering scores "+JSON.stringify(stages));
        }
        if(version==="after" && name==="preview"){
          const fighters=dialog.locator(".pa-fr-showdown-fighter");
          assert.equal(await fighters.count(),2);
          const data=await fighters.evaluateAll(nodes=>nodes.map(node=>{
            const img=node.querySelector(".pa-art img"), name=node.querySelector("strong");
            return [img.getBoundingClientRect().bottom<=name.getBoundingClientRect().top, img.style.transform];
          }));
          assert.deepEqual(data,[[true,"scaleX(-1)"],[true,""]],"verified preview art must face inwards and must not overlap names");
        }
        if(shots)await page.screenshot({path:join(shots,`${version}-${lite?"lite":"standard"}-${width}-${name}.jpg`),type:"jpeg",quality:91});
        kitByStage[name]=[...newBytes.keys()];
        imageByStage[name]=Object.fromEntries(imageResponses);
      };
      const started=Date.now();
      await page.getByRole("button",{name:"Open Arena"}).click();
      await dialog.getByRole("button",{name:"Find opponent",exact:true}).waitFor();
      await dialog.getByText(owned.name,{exact:true}).first().waitFor();
      const lobbyMs=Date.now()-started;
      await capture("battle");
      await click("My Companion");
      await dialog.getByText("Blood Rage",{exact:true}).waitFor();
      await dialog.getByText("Server preview for Lv 3",{exact:true}).waitFor();
      await capture("companion");
      await click("Leaderboard");
      await dialog.getByRole("heading",{name:"Hall of Champions",exact:true}).waitFor();
      const champion=dialog.getByRole("button",{name:"Preview challenge against @FrozenRival",exact:true});
      await champion.locator(".pa-owner-avatar").evaluate(i=>i.decode());
      await champion.locator("[data-pa-podium-art] img").evaluate(i=>i.decode());
      await capture("leaderboard");
      await champion.click();
      await dialog.getByRole("button",{name:"Start ranked battle",exact:true}).waitFor();
      assert.equal(await dialog.locator(".pa-owner-avatar").count(),1);
      await capture("preview");
      await click("Back to Leaderboard");
      await click("Browse anonymous companions");
      await click("Check ranked challenge");
      await dialog.getByRole("button",{name:"Start ranked battle",exact:true}).waitFor();
      assert.equal(await dialog.locator(".pa-owner-avatar").count(),0,"anonymous wire metadata must not leak");
      await click("Battle History");
      await dialog.getByRole("heading",{name:"Battle History",exact:true}).waitFor();
      const watches=dialog.getByRole("button",{name:"Watch replay",exact:true});
      await watches.first().waitFor();
      await capture("history");
      await watches.first().click();
      await dialog.locator(".pa-combatants").waitFor();
      assert.equal(await dialog.locator(".pa-owner-avatar").count(),0);
      await capture("replay");
      const skip=dialog.getByRole("button",{name:"Skip to result",exact:true});
      if(await skip.isVisible())await skip.click();
      await dialog.locator('[data-pa-result][data-outcome="victory"]').waitFor();
      await capture("result");
      const receipt=(await dialog.locator("[data-pa-result]").innerText()).replace(/\s+/g," ").trim();
      assert.match(receipt,/Victory/i);
      assert.match(receipt,/25 pet XP/);
      assert.match(receipt,/1 Armor shard/i);
      const victorySettlement=await dialog.locator("[data-pa-result]").evaluate(el=>({
        outcome:el.dataset.outcome,
        rank:el.querySelector("[data-pa-rank-delta]")?.textContent.trim(),
        awards:[...el.querySelectorAll(".pa-verdict-award")].map(p=>p.textContent.trim())
      }));
      await click("Back to Battle History");
      await watches.first().waitFor();
      await dialog.locator('[data-pa-history-outcome="draw"]').getByRole("button",{name:"Watch replay"}).click();
      await dialog.locator(".pa-combatants").waitFor();
      if(await skip.isVisible())await skip.click();
      await dialog.locator('[data-pa-result][data-outcome="draw"]').waitFor();
      assert.equal(await dialog.locator(".pa-owner-avatar").count(),0);
      assert.equal(await dialog.locator("[data-pa-result] .pa-verdict-award").count(),0);
      await capture("result-draw");
      await click("Back to Battle History");
      await dialog.locator('[data-pa-history-outcome="defeat"]').getByRole("button",{name:"Watch replay"}).click();
      await dialog.locator(".pa-combatants").waitFor();
      if(await skip.isVisible())await skip.click();
      await dialog.locator('[data-pa-result][data-outcome="defeat"]').waitFor();
      assert.equal(await dialog.locator("[data-pa-result] .pa-verdict-award").count(),0);
      await capture("result-defeat");
      assert.deepEqual(writes,[]);
      assert.deepEqual(errors,[]);
      const contract={settlement:victorySettlement,previewSelectors:wire.filter(v=>v.action==="async/preview").map(v=>v.body),replays:wire.filter(v=>v.action==="async/replay").map(v=>v.body)};
      const sum=entries=>Object.values(entries).reduce((a,b)=>a+b,0);
      const lobbyImageBytes=sum(imageByStage.battle), allVisitedImageBytes=sum(imageByStage["result-defeat"]);
      if(version==="before"){baselineContract=contract;baselineLobbyBytes=lobbyImageBytes;}
      else {
        assert.deepEqual(contract,baselineContract,"visible settlement and read request bodies must stay unchanged");
        assert(lobbyImageBytes<=baselineLobbyBytes,`polish increased the cold lobby image payload: ${baselineLobbyBytes} → ${lobbyImageBytes}`);
        assert(!Object.keys(imageByStage.battle).some(path=>path.endsWith("/v1/arena/frostbound-ring.webp")));
      }
      const cssBytes=await page.evaluate(()=>performance.getEntriesByType("resource").filter(e=>e.name.includes("/css/pet_arena")).reduce((sum,e)=>sum+e.encodedBodySize,0));
      const imageBytesByStage=Object.fromEntries(Object.entries(imageByStage).map(([name,paths])=>[name,sum(paths)]));
      const motionAtlasImages=Object.keys(imageByStage.result).filter(path=>path.includes("/pet_arena/motion-v2/") || (path.includes("/pet_motion/") && /atlas|sheet/i.test(path)));
      if(lite)assert.deepEqual(motionAtlasImages,[],"Lite must not load motion atlases");
      summary.push({width,version,lite,reducedMotion:reduce,lobbyReadyFixtureMs:lobbyMs,stylesheetEncodedBytes:cssBytes,
        lobbyImageBytes,allVisitedImageBytes,imageBytesByStage,motionAtlasImages,
        firstScreenKitBytes:kitByStage.battle.reduce((sum,k)=>sum+newBytes.get(k),0),
        allVisitedKitBytes:[...newBytes.values()].reduce((a,b)=>a+b,0),
        kitAssets:newBytes.size,mutatingRequests:writes.length});
      await page.close();
    }
  }
  console.log("FROSTBOUND_VISUAL_PASS",JSON.stringify(summary,null,2));
}finally{
  await browser?.close();await new Promise(done=>server.close(done));
}
