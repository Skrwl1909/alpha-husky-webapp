/** Actual adopt.js UI with isolated DTOs; no production reads or writes. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFileSync,mkdirSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {resolve,extname} from "node:path";
import {chromium} from "playwright";

const before=process.env.ADOPT_BASELINE==="1";
const dir=process.env.ADOPT_EVIDENCE;
if(dir)mkdirSync(dir,{recursive:true});
const local=process.env.ADOPT_HTTP_FIXTURE;
const icon="/images/pet_motion/v2/icywolf-master-1.webp";
const wolf={petType:"icywolf",name:"Icy Wolf",img:icon,price:280,price_tokens:0,canBuy:true,owned:false,
 adoptionProfile:{archetype:"mystic",rarity:"rare",baseStats:{strength:2,agility:1,defense:2,vitality:1,luck:1,intelligence:0},
 passives:[{name:"Void Howl",description:"Armor penetration"},{name:"Soul Drain",description:"Heal from damage"},{name:"Glitch Burst",description:"Chance of extra damage"}],firstPassiveCost:{runeDust:5,moonstoneOrb:0}},
 evolution:{requiredLevel:15,target:{name:"Icy Wolf Alpha",type:"icywolf_alpha",icon:"/images/pet_progression/v1/icywolf_alpha.webp"}}};
const lynx={petType:"arclynxkit",name:"Arc Lynx Kit",price:0,price_tokens:400,canBuy:true,owned:false,adoptionProfile:{archetype:"trickster"}};
const starter={petType:"husky",name:"Husky Pup",price:0,price_tokens:0,canBuy:false,owned:false,acquisition:"starter",adoptionProfile:{archetype:"feral"}};
const blocked={petType:"fracture_sentinel_pup",name:"Fracture Sentinel Pup",price:280,price_tokens:0,canBuy:false,owned:false,disabledReason:"SENTINEL_SET_REQUIRED"};
const state=local?JSON.parse(readFileSync(local,"utf8")).data:{
 resources:{bones:13,token:0},offers:{starter:[starter],locked:[blocked],bones:[wolf],token:[lynx],preview:[]}};
const shell=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;background:#101923;font:14px system-ui,sans-serif}</style>
<button id="open">Open Adoption Center</button><script src="/js/pet_sprite.js"></script><script src="/js/adopt.js"></script>
<script>
window.__ahAlphaAccountSession={};window.notices=[];window.calls=[];window.go=[];
window.toast=s=>notices.push(s);
window.HomeNav={openQuests(){go.push("quests");}};
Adopt.init({apiPost:async(p,b)=>{
 calls.push({p,b});const res=await fetch(p,{method:"POST",body:JSON.stringify(b)});
 const data=await res.json();
 if(!res.ok)throw Object.assign(Error(data.reason),{data,status:res.status});
 return data;
}});
document.querySelector("#open").onclick=()=>Adopt.open();
</script>`;
const mime={".webp":"image/webp",".png":"image/png",".js":"text/javascript; charset=utf-8"};
const server=createServer((req,res)=>{
 const path=new URL(req.url,"http://localhost").pathname;
 if(path==="/"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(shell);return;}
 const f=resolve("."+path);
 if(!/^\/(js\/(adopt|pet_sprite)\.js|images\/[\w./-]+)$/.test(path)||!f.startsWith(process.cwd()+"/")||path.includes("..")){res.writeHead(404).end();return;}
 try{
  const b=before&&path==="/js/adopt.js"?execFileSync("git",["show","9a75d314:js/adopt.js"]):readFileSync(f);
  res.writeHead(200,{"Content-Type":mime[extname(path)]||"application/octet-stream"}).end(b);
 }catch{res.writeHead(404).end();}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});

async function fixture(width, mode) {
 const page=await browser.newPage({viewport:{width,height:width>500?950:844},isMobile:width<=430,hasTouch:width<=430,reducedMotion:"reduce"});
 const errors=[],requests=[];page.on("pageerror",e=>errors.push(e.message));
 // State comes from the HTTP read projection when supplied; transport and purchase are fixtures.
 const observed=structuredClone(state);
 const row=observed.offers.bones.find(p=>p.petType==="icywolf");
 const gecko=observed.offers.token.find(p=>p.petType==="howliday_gecko");
 if(gecko)gecko.name="Howliday Gecko";
 if(mode==="exact"||mode==="reject"||mode==="retry")observed.resources.bones=280;
 if(mode==="over")observed.resources.bones=500;
 if(mode==="missing-balance")delete observed.resources.bones;
 if(mode==="mixed")row.price_tokens=7;
 if(mode==="owned")row.owned=true;
 if(mode==="preview"){row.previewOnly=true;row.canBuy=false;}
 if(mode==="old"){
  delete observed.offers.starter;delete observed.offers.locked;
  observed.offers.bones.forEach(p=>delete p.adoptionProfile);
 }
 const example=observed.offers.token.find(p=>p.petType==="arclynxkit");
 if(example)example.name="Arc Lynx Kit";
 if(mode==="credit")observed.resources.token=400;
 let buyCount=0,stateCount=0;
 await page.route("**/*",async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  if(u.pathname==="/webapp/adopt/state"){
   stateCount++;
   if(mode==="reload"&&stateCount===1)return route.fulfill({status:503,json:{ok:false,reason:"offline"}});
   requests.push({path:u.pathname});return route.fulfill({json:{ok:true,data:observed}});
  }
  if(u.pathname==="/webapp/adopt/buy"){
   const body=JSON.parse(route.request().postData()||"{}");
   assert.deepEqual(Object.keys(body).sort(),["petType","run_id"]);
   requests.push({path:u.pathname,body});buyCount++;
   if(mode==="reject")return route.fulfill({status:409,json:{ok:false,reason:"NOT_ENOUGH_FUNDS"}});
   if(mode==="retry"&&buyCount===1)return route.fulfill({status:503,json:{ok:false,reason:"STORE_UNAVAILABLE"}});
   assert(["exact","over","retry","credit"].includes(mode),"ineligible offer reached checkout: "+mode);
   const purchased=mode==="credit"?example:row;
   assert.equal(body.petType,purchased.petType);
   purchased.owned=true;
   if(mode==="credit")observed.resources.token-=400;else observed.resources.bones-=280;
   return route.fulfill({json:{ok:true,adopted:{petId:"local-match",type:body.petType,name:purchased.name}}});
  }
  if(u.pathname.startsWith("/webapp/"))throw Error("Unexpected API request "+u.pathname);
  return route.continue();
 });
 await page.goto(origin);
 await page.getByRole("button",{name:"Open Adoption Center"}).click();
 const dialog=page.getByRole("dialog");
 if(mode==="reload")await dialog.getByRole("button",{name:"Retry",exact:true}).click();
 const gallery=dialog.getByRole("button",{name:/^View Icy Wolf/});
 await gallery.waitFor();
 const screenshot=async label=>{
  if(dir&&width===390&&mode==="guest"){
   await dialog.evaluate(async el=>{await document.fonts.ready;await Promise.all([...el.querySelectorAll("img")].filter(i=>i.getBoundingClientRect().top<innerHeight).map(x=>x.decode().catch(()=>{})));});
   await page.screenshot({path:dir+"/"+(before?"before":"after")+"-"+label+".png"});
  }
 };
 await screenshot("gallery");
 if(!before){
  const sections=await dialog.locator(".adopt-section-heading").allTextContents();
  assert(sections.indexOf("Adopt with Bones")<sections.indexOf("Legacy credits"));
  if(mode==="guest"){
   const locked=dialog.getByRole("button",{name:/^View Fracture Sentinel Pup/});
   await locked.click();await dialog.getByText(/Requires the full Fracture Sentinel set equipped/).waitFor();
   assert.equal(await dialog.getByRole("button",{name:"Adopt companion",exact:true}).count(),0);
   await dialog.getByRole("button",{name:/Companions/}).click();
   await dialog.getByRole("button",{name:/^View Husky Pup/}).click();
   await dialog.getByText("Free starter · No purchase").waitFor();
   assert.equal(await dialog.getByRole("button",{name:"Adopt companion",exact:true}).count(),0);
   await dialog.getByRole("button",{name:/Companions/}).click();
  }
 }
 await (mode==="credit"?dialog.getByRole("button",{name:/^View Arc Lynx Kit/}):gallery).click();
 await screenshot("detail");
 if(before){await page.close();return;}
 assert(await dialog.locator(".adopt-body").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 if(mode==="guest"){
  await dialog.getByText("13 / 280 Bones · 267 to go").waitFor();
  await dialog.getByText("Advantage · +10% attack power").waitFor();
  await dialog.getByText("Disadvantage · −10% attack power").waitFor();
  await dialog.getByText("First level per passive: 5 Rune Dust.").waitFor();
  await dialog.getByRole("img",{name:"Icy Wolf Alpha"}).waitFor();
  assert.deepEqual(await dialog.locator(".adopt-stats dd").allTextContents(),["2","1","2","1","1","0"]);
  assert.equal(requests.filter(x=>x.path==="/webapp/adopt/buy").length,0);
  assert.equal(requests.length,1);
  await dialog.getByRole("button",{name:/Companions/}).click();
  await gallery.waitFor();
  assert(await gallery.evaluate(el=>el===document.activeElement),"gallery focus restored");
  await gallery.click();
  await dialog.getByRole("button",{name:"Browse Quest Board"}).click();
  assert.deepEqual(await page.evaluate(()=>go),["quests"]);
 }
 if(mode==="old")await dialog.getByText("Base stats unavailable.").waitFor();
 if(mode==="missing-balance")await dialog.getByText("Bones: balance unavailable.").waitFor();
 if(mode==="mixed")await dialog.getByText("The current checkout does not confirm this combined price.").waitFor();
 if(["exact","over","credit","reject","retry"].includes(mode)){
  const choose=dialog.getByRole("button",{name:"Adopt companion",exact:true});
  await choose.click();
  assert.equal(requests.filter(x=>x.path==="/webapp/adopt/buy").length,0);
  const confirm=dialog.getByRole("button",{name:"Confirm adoption",exact:true});
  assert((await confirm.boundingBox()).height>=44);
  await confirm.evaluate(btn=>{btn.click();btn.click();});
  if(mode==="retry"){
   await choose.waitFor();await choose.click();await confirm.click();
  }
  if(mode==="reject"){
   await page.waitForFunction(()=>notices.includes("Not enough Bones."));
  }else await dialog.getByRole("heading",{name:(mode==="credit"?"Arc Lynx Kit":"Icy Wolf")+" joined your pack."}).waitFor();
  const writes=requests.filter(x=>x.path==="/webapp/adopt/buy");
  assert.equal(writes.length,mode==="retry"?2:1);
  if(mode==="retry")assert.deepEqual(writes[0].body,writes[1].body);
 }else{
  assert.equal(await dialog.getByRole("button",{name:"Adopt companion",exact:true}).count(),0);
  assert.equal(requests.filter(x=>x.path==="/webapp/adopt/buy").length,0);
 }
 assert.deepEqual(errors,[]);
 console.log("PASS",width,mode);
 await page.close();
}

try{
 if(before){await fixture(390,"guest");}
 else{
  for(const w of [320,390,430,1280])await fixture(w,"guest");
  for(const mode of ["exact","over","credit","reject","retry","mixed","missing-balance","owned","preview","old","reload"])
   await fixture(390,mode);
 }
}finally{await browser.close();await new Promise(ok=>server.close(ok));}
