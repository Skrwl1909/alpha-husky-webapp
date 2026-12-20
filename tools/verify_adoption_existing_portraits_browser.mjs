/** Gallery close-out: public production image bytes cached by an operator, no game account/API traffic. */
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFileSync,mkdirSync} from "node:fs";
import {resolve,extname} from "node:path";
import {chromium} from "playwright";

const rows=JSON.parse(readFileSync(process.env.ADOPT_PORTRAIT_OFFERS,"utf8"));
const remote=JSON.parse(readFileSync(process.env.ADOPT_PORTRAIT_CACHE,"utf8"));
const out=process.env.ADOPT_PORTRAIT_EVIDENCE;
if(out)mkdirSync(out,{recursive:true});
const sheet=Object.keys(remote).find(u=>u.includes("/howlbyte/"));
assert(sheet);
const names={husky:"Husky Pup",defaultpup:"Default Pup",rustypup:"Rusty Pup",robopup:"Robo Pup",crowpup:"Crow Pup",
 darkhuskypup:"Dark Husky Pup",icywolf:"Icy Wolf",fennecfox:"Fennec Fox",fracture_sentinel_pup:"Fracture Sentinel Pup",
 howliday_gecko:"Howliday Gecko",nebulapup:"Nebula Pup",arclynxkit:"Arc Lynx Kit",frostfawn:"Frost Fawn",howlbyte:"Howlbyte"};
const offers={starter:[],bones:[],locked:[],token:[],preview:[]};
for(const row of rows){
 const type=row.id;
 const offer={petType:type,name:type,img:row.catalogUrl,price:280,price_tokens:0,canBuy:true};
 if(type==="icywolf")offer.evolution={target:{name:"icywolf_alpha",type:"icywolf_alpha",icon:"https://res.cloudinary.com/dnjwvxinh/image/upload/f_auto,q_auto/pets/icywolf_alpha"},requiredLevel:15};
 if(type==="husky"){offer.price=0;offer.canBuy=false;offer.acquisition="starter";offers.starter.push(offer);}
 else if(type==="fracture_sentinel_pup"){offer.canBuy=false;offer.disabledReason="SENTINEL_SET_REQUIRED";offers.locked.push(offer);}
 else if(type==="howlbyte"){
  offer.canBuy=false;offer.previewOnly=true;offer.price=0;
  offer.spriteSheetUrl="/fixture/howlbyte.webp";offer.sprite={frameW:192,frameH:208,cols:8,rows:{idle:0,walk:1},fps:8};
  offers.preview.push(offer);
 }else if(row.groups.includes("token")){offer.price=0;offer.price_tokens=400;offers.token.push(offer);}
 else offers.bones.push(offer);
}
const start=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;background:#101923;font:14px system-ui,sans-serif}</style><button id="open">Open Adoption Center</button>
<script src="/js/pet_sprite.js"></script><script src="/js/adopt.js"></script>
<script>window.paths=[];Adopt.init({apiPost:async p=>{paths.push(p);if(p!=="/webapp/adopt/state")throw Error("Only gallery reads");return ${JSON.stringify({ok:true,data:{offers,resources:{bones:13,token:0}}})};}});document.querySelector("#open").onclick=()=>Adopt.open();</script>`;
const mime={".webp":"image/webp",".js":"text/javascript; charset=utf-8"};
const server=createServer((req,res)=>{
 const path=new URL(req.url,"http://localhost").pathname;
 if(path==="/"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(start);return;}
 // Same-origin replay of exact fetched bytes, for the canvas pixel assertion only.
 if(path==="/fixture/howlbyte.webp"){res.writeHead(200,{"Content-Type":remote[sheet].mime}).end(readFileSync(remote[sheet].file));return;}
 const f=resolve("."+path);
 if(!/^\/(js\/(adopt|pet_sprite)\.js|images\/[\w./-]+)$/.test(path)||!f.startsWith(process.cwd()+"/")||path.includes("..")){res.writeHead(404).end();return;}
 try{res.writeHead(200,{"Content-Type":mime[extname(path)]||"application/octet-stream"}).end(readFileSync(f));}
 catch{res.writeHead(404).end();}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const origin="http://127.0.0.1:"+server.address().port;
const br=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
try{
 for(const width of [320,390,430,1280]){
  const page=await br.newPage({viewport:{width,height:844},hasTouch:width<500,isMobile:width<500,reducedMotion:"reduce"});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>{
   const u=route.request().url();if(u.startsWith(origin+"/"))return route.continue();
   const hit=remote[u];
   if(hit?.status===200)return route.fulfill({contentType:hit.mime,body:readFileSync(hit.file)});
   return route.fulfill({status:404,body:"No public portrait"});
  });
  await page.goto(origin);await page.getByRole("button",{name:"Open Adoption Center"}).click();
  const modal=page.getByRole("dialog");
  assert.equal(await modal.locator(".adopt-card").count(),rows.length);
  await modal.locator(".adopt-card-art img").evaluateAll(imgs=>imgs.forEach(n=>n.loading="eager"));
  let painted=0;
  for(const row of rows){
   const name=names[row.id];
   const card=modal.getByRole("button",{name:new RegExp("^View "+name+" ·")});
   await card.waitFor({timeout:12000});
   const art=card.locator(".adopt-card-art");
   if(row.id==="howliday_gecko"){
    await art.getByText("Portrait unavailable",{exact:true}).waitFor({timeout:12000});
   }else if(row.id==="howlbyte"){
    const canvas=art.locator("canvas");await canvas.waitFor({timeout:12000});
    assert(await canvas.evaluate(c=>{const a=c.getContext("2d").getImageData(0,0,c.width,c.height).data;return a.some((v,i)=>i%4===3&&v>32);}));
    painted++;
   }else{
    const img=art.locator("img");await img.evaluate(async n=>await n.decode());
    assert(await img.evaluate(n=>n.naturalWidth>0));painted++;
    if(["defaultpup","icywolf"].includes(row.id))assert.match(await img.getAttribute("src"),row.id==="defaultpup"?/pet_progression\/v1\/defaultpup\.webp$/:/icywolf-master-1\.webp$/);
   }
  }
  if(out && width===390)await modal.screenshot({path:out+"/gallery-390.png"});
  await modal.getByRole("button",{name:/^View Icy Wolf ·/}).click();
  const stage=modal.locator(".adopt-evolve");
  await stage.getByText("Icy Wolf Alpha",{exact:true}).waitFor();
  assert.match(await stage.locator("img").getAttribute("src"),/pet_progression\/v1\/icywolf_alpha\.webp$/);
  await stage.locator("img").evaluate(async n=>{n.loading="eager";await n.decode();});
  assert(await modal.locator(".adopt-body").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  assert.deepEqual(await page.evaluate(()=>paths),["/webapp/adopt/state"]);
  assert.deepEqual(errors,[]);
  console.log("PASS",width,painted+"/"+rows.length,"actual artwork · Gecko fallback · canonical names · Icy Wolf Alpha");
  await page.close();
 }
}finally{await br.close();await new Promise(ok=>server.close(ok));}
