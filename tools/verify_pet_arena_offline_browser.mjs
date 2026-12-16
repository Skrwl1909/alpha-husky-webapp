/** Real Arena entry + existing playback, signed P2 loopback only. Base state is a fixture. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";

const file = process.env.PET_ARENA_OFFLINE_SIGNED_FILE;
if (!file) throw new Error("Set PET_ARENA_OFFLINE_SIGNED_FILE to the isolated backend harness auth file.");
const signed = JSON.parse(await readFile(file,"utf8"));
assert.equal(signed.testOnly,true);
assert.match(signed.url,/^http:\/\/127\.0\.0\.1:\d+$/);
const prefix = "/webapp/pet-arena/";
const client = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
  <button id="open">Open Pet Arena</button><script src="/js/arena.js"></script>
  <script>Arena.init({apiPost:async(path, body)=>{
    const r=await fetch(path,{method:"POST", headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const j=await r.json();if(!r.ok)throw Object.assign(new Error(j.error),{status:r.status,data:j});return j;
  }});document.getElementById("open").onclick=()=>void Arena.open();</script>`;
const app=createServer(async(req,res)=>{
  const path = new URL(req.url,"http://localhost").pathname;
  if(path==="/"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(client);return;}
  if(!/^\/(js\/arena\.js|(?:css|images|assets)\/[\w./-]+)$/.test(path) || path.split("/").includes("..")){
    res.writeHead(404).end();return;
  }
  try {
    const content=await readFile(resolve("."+path));
    res.writeHead(200,{"Content-Type":path.endsWith(".js")?"text/javascript; charset=utf-8":path.endsWith(".css")?"text/css":
      path.endsWith(".webp")?"image/webp":path.endsWith(".png")?"image/png":"application/octet-stream"}).end(content);
  } catch {res.writeHead(404).end();}
});
await new Promise(r=>app.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+app.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.PET_ARENA_CHROMIUM,args:["--no-sandbox"]});
const profiles=signed.profiles, calls=[], errors=[];
let loseFirstStart=true;
const fracture=process.env.PET_ARENA_TEST_FRACTURE==="1";
const species=fracture?{"1":"fracture_sentinel","2":"fracture_sentinel_pup","3":"unknown_fixture_species"}:{"1":"husky","2":"icywolf","3":"husky"};
async function player(id,{off=false,flip=false,width=390,live=false}={}){
  let probeSeen=false, liveWrites=0, queue=null;
  const p=await browser.newPage({viewport:{width,height:823},hasTouch:true,reducedMotion:"reduce"});
  p.on("pageerror",err=>errors.push(err.message));
  await p.route("**/*",async route=>{
    const artURL=new URL(route.request().url());
    if(artURL.hostname==="res.cloudinary.com" && /\/(?:fracture_sentinel_(?:pet|pup)|husky|icywolf)\.png$/.test(artURL.pathname)){
      if(process.env.FRACTURE_ART_FAIL==="1") return route.abort();
      return route.fulfill({contentType:"image/png",body:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=","base64")});
    }
    const url=new URL(route.request().url()), path=url.pathname;
    if(url.origin!==origin) return route.abort();
    if(!path.startsWith(prefix)) return route.continue();
    const body=route.request().postDataJSON()||{}, profile=profiles[id];
    const pet={id:profile.petId,name:"QA companion",species:species[id],archetype:id==="2"?"mystic":"feral",level:10};
    const model=()=>({ok:true,pets:[pet],passives:[],selectedPetId:pet.id,equippedPetId:pet.id,freeLeft:2,
      available:true,canQueue:true,...(live?{waitingCount:0,rankingAvailable:true,queue}:{})});
    if(path===prefix+"state") return route.fulfill({json:model()});
    if(live&&path===prefix+"queue"){
      liveWrites++;
      assert.equal(body.petId,profile.petId);assert.ok(body.run_id);
      queue={id:"fixture-live-ticket",petId:profile.petId,practiceIn:30,expiresIn:60,canLeave:true};
      return route.fulfill({json:model()});
    }
    if (!path.startsWith(prefix+"async/")) throw new Error("unexpected legacy write "+path);
    const action=path.slice((prefix+"async/").length);
    const record={id,action,body};
    calls.push(record);
    if(off || (flip && probeSeen)) return route.fulfill({status:404,json:{ok:false,error:"NOT_FOUND"}});
    if (action==="defense") probeSeen=true;
    const r=await fetch(signed.url+path,{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({...body,init_data:profile.init_data})});
    const result=await r.json();
    record.result=result;
    if (action==="start"&&id==="1"&&loseFirstStart&&r.ok) {
      loseFirstStart=false;return route.fulfill({status:503,json:{ok:false,error:"PLAYER_STORE_UNAVAILABLE"}});
    }
    return route.fulfill({status:r.status,json:result});
  });
  const offProof=off?p.waitForResponse(r=>r.url().endsWith("/async/defense")&&r.status()===404):null;
  await p.goto(origin);
  await p.getByRole("button",{name:"Open Pet Arena"}).click();
  const d=p.getByRole("dialog",{name:"Pet Arena"});
  await d.getByRole("button",{name:"Find opponent"}).waitFor();
  if(offProof) await offProof;
  if(!off) {
    await d.locator("[data-pa-find]").click(); // Present only after signed capability confirmation.
    await d.getByRole("heading",{name:"Choose how to battle",exact:true}).waitFor();
    await d.getByRole("button",{name:"Join live queue",exact:true}).waitFor();
    assert.equal(calls.some(c=>c.action==="start"&&c.id===id),false,"opening the chooser cannot deploy");
    if(!live) await d.getByRole("button",{name:"Companion Challenges",exact:true}).click();
  }
  return {p,d,get liveWrites(){return liveWrites;}};

}
const group=(d,heading)=>d.getByRole("heading",{name:heading,exact:true}).locator("..");
const actionCount=action=>calls.filter(c=>c.action===action).length;
const verifyPortraits=async(d, reverse=false)=>{
  const attack=fracture?["fracture_sentinel_pet","fracture_sentinel_pup"]:["husky","icywolf"];
  const expected=reverse?attack.toReversed():attack;
  for(const [i,side] of ["player","opponent"].entries()){
    const holder=d.locator(`[data-actor="${side}"] .pa-art`);
    if(process.env.FRACTURE_ART_FAIL==="1"){
      await holder.locator(".pa-art-fallback").waitFor();
    }else{
      const art=holder.locator("img:not(.pa-art-fallback)");
      await art.waitFor();
      assert.match(await art.getAttribute("src"),new RegExp((fracture?"/v1779700496":"")+"/pets/"+expected[i]+"\\.png$"));
      await art.evaluate(i=>i.decode());
      assert.equal(await holder.locator("canvas").count(),0);
    }
  }
};
const finish=d=>d.getByRole("button",{name:"Skip to result"}).click();
const historyTab=d=>d.getByRole("button",{name:"Battle History",exact:true}).click();
const historyButton=(d,role)=>d.getByRole("heading",{name:role==="Attack"?"Your challenges":"Your defenses"}).locator("xpath=following-sibling::*[1]").getByRole("button",{name:"Watch replay"});
const challengeTab=async d=>{await d.getByRole("button",{name:"Battle",exact:true}).click();await d.locator("[data-pa-find]").click();await d.getByRole("button",{name:"Companion Challenges",exact:true}).click();};
try {
  const a=await player("1",{width:320});
  await a.d.getByText("No eligible opponents have shared a companion right now.",{exact:true}).waitFor();
  assert.equal(actionCount("start"),0);
  const d=await player("2",{width:430});
  await d.d.getByRole("button",{name:"Share equipped companion"}).click();
  await d.d.getByText("Your companion is now available for challenges.",{exact:true}).waitFor();
  assert.deepEqual(calls.find(c=>c.id==="2"&&c.action==="register").body,{petId:profiles["2"].petId,consent:true});
  await d.p.close();

  await a.d.getByRole("button",{name:"Refresh opponents"}).click();
  await a.d.getByRole("button",{name:"Preview opponent"}).click();
  await a.d.getByRole("heading",{name:"Ready to challenge"}).waitFor();
  assert.equal(actionCount("start"),0,"preview must not deploy");
  const preview=a.d.getByRole("heading",{name:"Ready to challenge"}).locator("..");
  assert.equal(await preview.locator("[data-pa-challenge-art] img").count(),1);
  assert.equal(await a.d.getByRole("button",{name:"Preview opponent"}).count(),0,"no redundant list in confirmed preview");
  assert.equal(await a.d.evaluate(e=>e.scrollWidth<=e.clientWidth),true,"320 CSS-pixel panel does not overflow");
  await a.d.getByRole("button",{name:"Start battle",exact:true}).evaluate(btn=>{btn.click();btn.click();});
  await a.d.getByRole("button",{name:"Confirm previous battle"}).click();
  await finish(a.d);
  await verifyPortraits(a.d);
  const launches=calls.filter(c=>c.action==="start");
  assert.equal(launches.length,2);
  assert.deepEqual(launches[0].body,launches[1].body,"retry uses the exact same idempotency request");
  assert.equal(launches[0].result.battle,launches[1].result.battle);
  const accepted=launches[1].result;
  assert.equal(accepted.unranked,true);
  assert.equal(await a.d.locator("[data-pa-result]").getAttribute("data-outcome"),accepted.result.winner==="attacker"?"victory":"defeat");
  const last=accepted.result.steps.at(-1);
  assert.equal(await a.d.getByRole("progressbar",{name:"Your pet HP"}).getAttribute("aria-valuetext"),`${last.playerHp} of ${last.playerHpMax} HP`);
  assert.equal(await a.d.locator("[data-pa-result] .pa-verdict-award").count(),0);
  assert.equal(await a.d.locator("[data-pa-rank-delta]").count(),0);
  await a.d.getByRole("button",{name:"Find another opponent"}).click();
  await a.d.getByRole("button",{name:"Preview opponent"}).waitFor();
  const discoverBeforeHistory=actionCount("discover");
  await historyTab(a.d);
  await historyButton(a.d,"Attack").click();
  assert.equal(actionCount("discover"),discoverBeforeHistory,"history does not trigger discovery");
  await finish(a.d);
  await a.d.getByRole("button",{name:"Back to Battle History"}).click();
  await historyButton(a.d,"Attack").waitFor();
  if(process.env.PET_ARENA_OFFLINE_EXPECT_ACCOUNT_CAP==="1"){
    await challengeTab(a.d);
    await a.d.getByRole("button",{name:"Preview opponent"}).click();
    await a.d.getByRole("button",{name:"Start battle",exact:true}).click();
    await a.d.getByText("You’ve reached your companion challenge limit.",{exact:false}).waitFor({timeout:6000}).catch(async err=>{
      console.error("cap test", calls.filter(c=>c.action==="start").map(c=>({accepted:c.result?.ok,error:c.result?.error})), await a.d.innerText());
      throw err;
    });
    const limited=calls.filter(c=>c.action==="start").at(-1);
    assert.equal(limited.result.error,"ASYNC_START_ACCOUNT_LIMIT");
    assert.notEqual(limited.body.run_id,launches[1].body.run_id,"a fresh explicit deploy has a new token");
    assert.equal(await a.d.getByRole("button",{name:"Confirm previous battle"}).count(),0,"definitive denial isn't an ambiguous token");
    await historyTab(a.d);
    await historyButton(a.d,"Attack").waitFor();
    assert.equal(await historyButton(a.d,"Attack").count(),1,"denial added no battle or credit");
    assert.equal(await a.d.locator("[data-pa-result], [data-pa-rank-delta]").count(),0);
    console.log("PASS actual signed account cap · definitive denial, history retained, no extra battle");
  }

  const defender=await player("2",{width:430});
  await historyTab(defender.d);
  await historyButton(defender.d,"Defense").click();
  await finish(defender.d);
  await verifyPortraits(defender.d,true);
  assert.equal(await defender.d.locator("[data-pa-result]").getAttribute("data-outcome"),accepted.result.winner==="defender"?"victory":"defeat");
  assert.equal(await defender.d.getByRole("progressbar",{name:"Your pet HP"}).getAttribute("aria-valuetext"),`${last.enemyHp} of ${last.enemyHpMax} HP`);
  await defender.d.getByRole("button",{name:"Back to Battle History"}).click();
  await challengeTab(a.d);
  await a.d.getByRole("button",{name:"Preview opponent",exact:true}).click();
  await a.d.getByRole("heading",{name:"Ready to challenge",exact:true}).waitFor();
  await challengeTab(defender.d);
  await defender.d.getByRole("button",{name:"Stop sharing companion"}).click();
  await defender.d.getByText("Your companion is no longer shared.",{exact:true}).waitFor();
  const startsBeforeStale=actionCount("start");
  await a.d.getByRole("button",{name:"Start battle",exact:true}).click();
  await a.d.getByText("A companion changed since the preview.",{exact:false}).waitFor();
  assert.equal(actionCount("start"),startsBeforeStale+1);
  assert.equal(calls.filter(c=>c.action==="start").at(-1).result.ok,false);
  assert.equal(await a.d.getByRole("button",{name:"Confirm previous battle"}).count(),0);
  await historyTab(a.d);
  await historyButton(a.d,"Attack").waitFor();
  assert.equal(await historyButton(a.d,"Attack").count(),1,"stale preview adds no accepted battle");
  await historyTab(defender.d);
  await historyButton(defender.d,"Defense").click();
  await finish(defender.d);
  assert.equal(await defender.d.getByRole("progressbar",{name:"Your pet HP"}).getAttribute("aria-valuetext"), `${last.enemyHp} of ${last.enemyHpMax} HP`);
  await challengeTab(a.d);
  await a.d.getByText("No eligible opponents have shared a companion right now.",{exact:true}).waitFor();
  assert.equal(await a.d.getByRole("button",{name:"Preview opponent"}).count(),0);
  if (fracture) {
    const unknown=await player("3");
    const unsupported="Your equipped companion isn’t eligible for these challenges.";
    await unknown.d.getByText(unsupported,{exact:true}).waitFor();
    await unknown.d.getByRole("button",{name:"Share equipped companion"}).click();
    await unknown.d.getByRole("status").filter({hasText:unsupported}).waitFor();
    assert.equal(await unknown.d.getByRole("button",{name:"Watch replay"}).count(),0);
    await unknown.p.close();
  }

  const disabled=await player("3",{off:true});
  assert.equal(await disabled.d.getByRole("button",{name:"Companion Challenges",exact:true}).count(),0,"no promotion before positive availability");
  await historyTab(disabled.d);
  await disabled.d.getByRole("button",{name:"Watch last live duel",exact:true}).waitFor();
  assert.equal(await disabled.d.getByRole("heading",{name:"Companion Challenges"}).count(),0);
  await disabled.p.close();
  const old=await player("3",{flip:true});
  await old.d.getByText("Companion challenges are unavailable.",{exact:false}).waitFor();
  await old.d.getByRole("button",{name:"Battle",exact:true}).click();
  await old.d.getByRole("button",{name:"Find opponent"}).waitFor();
  assert.equal(await old.d.getByRole("button",{name:"Companion Challenges",exact:true}).count(),0);
  const live=await player("3",{live:true});
  await live.d.getByText("Live duels can count toward Arena rank.",{exact:false}).waitFor();
  await live.d.getByText("No opponents waiting right now.",{exact:true}).waitFor();
  assert.equal(live.liveWrites,0);
  if(process.env.PET_ARENA_FINDER_CAPTURE)await live.d.screenshot({path:process.env.PET_ARENA_FINDER_CAPTURE,animations:"disabled"});
  await live.d.getByRole("button",{name:"Back",exact:true}).click();
  await live.d.locator("[data-pa-find]").click();
  assert.equal(live.liveWrites,0,"close/reopen must not join");
  const join=live.d.getByRole("button",{name:"Join live queue",exact:true});
  await join.evaluate(btn=>{btn.click();btn.click();});
  await live.d.getByRole("button",{name:"Leave queue",exact:true}).waitFor();
  assert.equal(live.liveWrites,1,"rapid repeated clicks create only one live queue request");
  assert.equal(await live.d.getByRole("button",{name:"Companion Challenges",exact:true}).count(),0);
  await live.p.close();
  assert.deepEqual(errors,[]);
  assert.deepEqual([...new Set(calls.map(c=>c.action))].sort(),["defense","discover","history","preview","register","replay","start","withdraw"]);
  console.log("PASS signed P2 browser · empty, opt-in, offline opponent, preview, explicit deploy, lost reply idempotency, result, bilateral immutable history/replay, withdrawal, unrelated privacy and mock OFF/live fallback and one explicit guarded live queue write · no hidden queue, rank or reward calls");
} finally {await browser.close();await new Promise(r=>app.close(r));}
