/** Real MyPets, PetSprite and Adopt modules against controlled API replies. Never contacts production. */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const output = process.env.PET_PROGRESSION_QA_DIR;
const art = process.env.PET_PROGRESSION_QA_ART_DIR;
const baseline = output && execFileSync("git", ["show", "217ac00b:js/mypets.js"]);
const shell = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/css/phantom_echo.css"><style>body{font:14px system-ui,sans-serif;background:#141d23;color:white}</style></head><body>
<button class="btn mypets">My Pets</button><script src="/js/pet_sprite.js"></script><script src="/js/boot_loaders.js"></script>
<script src="MYPETS"></script></body></html>`;
const mime = {".js":"application/javascript",".css":"text/css",".webp":"image/webp",".png":"image/png",".svg":"image/svg"};
const server = createServer(async (req, res) => {
  const path = new URL(req.url,"http://localhost").pathname;
  if (path === "/" || path === "/before") {
    return res.writeHead(200,{"content-type":"text/html"}).end(shell.replace("MYPETS",path === "/" ? "/js/mypets.js" : "/baseline.js"));
  }
  if (path === "/baseline.js" && baseline) return res.writeHead(200,{"content-type":"application/javascript"}).end(baseline);
  if (path === "/qa-control.svg") return res.writeHead(200,{"content-type":"image/svg+xml"}).end('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><path fill="#a2c9da" d="M64 8L115 72 64 118 13 72Z"/></svg>');
  const local = art && path.startsWith("/qa-art/") ? resolve(art,path.split("/").at(-1)) : resolve(root,"."+path);
  if (!local.startsWith(root+sep) && (!art || !local.startsWith(resolve(art)+sep))) return res.writeHead(403).end();
  try {
    return res.writeHead(200,{"content-type":mime[extname(local)] || "application/octet-stream"}).end(await readFile(local));
  } catch (_) { if (!res.headersSent) res.writeHead(404); res.end(); }
});
await new Promise(done => server.listen(0,"127.0.0.1",done));
const origin = "http://127.0.0.1:"+server.address().port;
const browser = await chromium.launch({...(process.env.CHROMIUM_BIN ? {executablePath:process.env.CHROMIUM_BIN} : {}),args:["--no-sandbox"]});
const colors = {
  pup:art ? "/qa-art/darkhuskypup.png" : "/qa-control.svg",
  evolved:art ? "/qa-art/darkhusky_alpha.png" : "/qa-control.svg",
  starter:art ? "/qa-art/husky.png" : "/qa-control.svg",
};
const base = (withCompanions=true) => ({
  activePetId:withCompanions ? "pup-id" : null,
  actionCooldowns:{feed:{remainingSec:0},pet:{remainingSec:0}},
  pets:withCompanions ? {
    "pup-id":{
      id:"pup-id",name:"Dark Husky Pup",is_active:true,type:"darkhuskypup",level:4,xp:26,xp_needed:80,form:"base",
      arenaPassives:[{key:"backstab",name:"Backstab",level:2}],
      arena_type:"trickster",arena_label:"Trickster",icon:colors.pup,pendingStatPoints:2,
      effectiveStats:{str:2,agi:6,def:3,vit:3,int:2,luk:2},
      evolution:{
        target:{name:"Dark Husky Alpha",type:"darkhusky_alpha",icon:colors.evolved},requiredLevel:6,
        costs:[{key:"bones",label:"Bones",amount:80,available:16},{key:"scrap",label:"Scrap",amount:4,available:2}],
        ready:false,blockedReason:"LEVEL_TOO_LOW",quote:"early-quote",xpReset:true,
        stats:[{key:"str",before:2,after:5},{key:"agi",before:6,after:9},{key:"vit",before:3,after:2}],
        passive:{key:"phantomstep",name:"Phantom Step",before:0,after:1}
      }
    },
    "second-id":{
      id:"second-id",is_active:false,name:"Husky Pup",type:"husky",level:1,xp:4,xp_needed:20,
      arena_type:"feral",arena_label:"Feral",icon:colors.starter,pendingStatPoints:0,effectiveStats:{str:1,vit:3}
    }
  } : {}
});
function ready() {
  const state=base();
  const pup=state.pets["pup-id"];
  pup.level=6;pup.xp=42;pup.xp_needed=120;
  const evo=pup.evolution;
  evo.ready=true;evo.blockedReason="";evo.quote="ready-quote";evo.costs[0].available=100;evo.costs[1].available=4;
  return state;
}
const offer = {
  petType:"darkhuskypup",name:"Dark Husky Pup",img:colors.pup,price:199,canBuy:true,
  evolution:{requiredLevel:6,target:{name:"Dark Husky Alpha",icon:colors.evolved}}
};
const plainOffer = {petType:"husky",name:"Husky Pup",img:colors.starter,price:45,canBuy:true};
function adapter(state) {
  window.qa = { state, invitations:0, calls:[], mode:"fresh", canReply:false, delay:null, settled:null };
  window.addEventListener("ah:companion-evolution-confirmed", ({detail}) => { ++qa.invitations; qa.invitedPet=detail.petId; });
  window.PhantomEcho = {
    init(){},load:async()=> ({own:true}),isAvailable:()=>true,equippedFor:id => id==="pup-id",
    openPet(id){ window.qa.echoPet = id; }, close(){}
  };
  window.ensureArenaLoaded = async () => true;
  window.Arena = {open:async opts => {window.qa.arena=opts;return true;}};
  window.ensureAdoptLoaded = async (apiPost) => {
    await new Promise((done,fail) => {
      if (window.Adopt) return done();
      const script = document.createElement("script");
      script.src = "/js/adopt.js";
      script.onload=done;script.onerror=fail;document.head.appendChild(script);
    });
    window.Adopt.init({apiPost});
  };
  window.apiPost = async (path,arg={}) => {
    const { qa } = window;
    qa.calls.push([path,structuredClone(arg)]);
    if (path === "/webapp/pets/state") return {ok:true,pets:structuredClone(qa.state)};
    if (path === "/webapp/adopt/state") return {ok:true,offers:{bones:[qa.offer,qa.plainOffer]},resources:{bones:100}};
    if (path === "/webapp/pets/set") {
      for (const p of Object.values(qa.state.pets)) p.is_active=p.id===arg.petId;
      qa.state.activePetId=arg.petId;return {ok:true,pets:structuredClone(qa.state)};
    }
    if (path === "/webapp/pet/stat") {
      const p=qa.state.pets[arg.petId];p.pendingStatPoints-=1;p.effectiveStats[arg.statKey]+=1;
      const delta=p.evolution?.stats?.find(x => x.key===arg.statKey);if(delta){ delta.before+=1;delta.after+=1; }
      return {ok:true,pets:structuredClone(qa.state)};
    }
    if (path === "/webapp/pet/feed" || path === "/webapp/pet/pet") {
      const action=path.split("/").at(-1);
      qa.state.pets[qa.state.activePetId].xp+=1;
      qa.state.actionCooldowns[action]={nextAvailableAt:Math.floor(Date.now()/1000)+30};
      return {ok:true,pets:structuredClone(qa.state),message:"Action confirmed."};
    }
    if (path !== "/webapp/pets/evolve") throw new Error("Unexpected request: "+path);
    if (qa.mode === "held") await new Promise(resolve => { qa.delay=resolve; });
    if (qa.mode === "stale") return {ok:false,reason:"STALE_QUOTE"};
    if (qa.mode === "recovery") return {ok:false,reason:"RECOVERY_REQUIRED"};
    if (qa.settled) return {ok:true,replayed:true,evolutionReceipt:qa.settled,pets:structuredClone(qa.state)};
    const pup=qa.state.pets[arg.petId];
    const evo=pup.evolution;
    qa.settled={petId:pup.id,fromName:pup.name,toName:evo.target.name,target:evo.target,stats:evo.stats,passive:evo.passive};
    pup.name=evo.target.name;pup.icon=evo.target.icon;pup.form="evolved";pup.xp=0;
    for (const stat of evo.stats) pup.effectiveStats[stat.key]=stat.after;
    delete pup.evolution;
    if (qa.mode === "lost") throw new TypeError("Response lost after modeled commit");
    return {ok:true,replayed:false,evolutionReceipt:qa.settled,pets:structuredClone(qa.state)};
  };
  window.MyPets.init({apiPost:window.apiPost});
}
async function pageFor(width,state,opts = {}) {
  const context=await browser.newContext({
    viewport:{width,height:opts.height || 780}, isMobile:width<500, hasTouch:width<500,
    reducedMotion:opts.reducedMotion || "no-preference",
    ...(opts.video ? {recordVideo:{dir:resolve(output,"webm"),size:{width:390,height:780}}} : {}),
  });
  await context.route("**/*",r => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
  const page=await context.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror",err=>{ errors.push(err.message); });
  await page.goto(origin+(opts.before?"/before":"/"));
  await page.evaluate(adapter,state);
  await page.evaluate(({offer,plainOffer,lite,inset})=>{
    window.qa.offer=offer;window.qa.plainOffer=plainOffer;
    if (lite) document.documentElement.classList.add("ah-perf-lite");
    if (inset) {
      document.documentElement.style.setProperty("--tg-content-safe-area-inset-top","49px");
      document.documentElement.style.setProperty("--tg-safe-area-inset-bottom","26px");
    }
  },{offer,plainOffer,lite:opts.lite,inset:opts.inset});
  await page.getByRole("button",{name:"My Pets",exact:true}).click();
  await page.locator("#mypetsList > :first-child").waitFor();
  return {page,context};
}
async function snap(page,name) {
  if (!output) return;
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.querySelectorAll("#mypetsModal .den-hero img,#mypetsModal .den-compare img,#mypetsModal .petImg")].map(img => img.decode().catch(()=>{})));
  });
  await page.screenshot({path:resolve(output,name)});
}
async function assertGeometry(page,width) {
  const panel=page.locator("#mypetsModal .panel");
  assert.equal(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth),true,`horizontal scroll at ${width}`);
  const artBox=await page.locator(".den-stage").boundingBox();
  assert.ok(artBox.width>width*.8 && artBox.height>=180);
  const close=await page.locator("#mypetsModal [data-close]").boundingBox();
  assert.ok(close.height>=44 && close.width>=44);
}
const errors=[];
try {
  if (output) await mkdir(output,{recursive:true});
  for (const width of [320,360,390,430,844]) {
    const {page,context}=await pageFor(width,base(),{inset:true});
    await page.getByRole("heading",{name:"Dark Husky Pup"}).waitFor();
    assert.match(await page.locator(".den-passives").innerText(),/Backstab Lv 2/);
    await assertGeometry(page,Math.min(width,580));
    assert.ok(await page.locator("#mypetsModal .head").evaluate(el=>el.getBoundingClientRect().top>=49));
    assert.match(await page.locator(".den-progress").innerText(),/26 \/ 80/);
    await page.getByRole("button",{name:"View evolution path"}).click();
    assert.match(await page.locator(".den-sheet").innerText(),/Requires|required level/i);
    assert.match(await page.locator(".den-sheet").innerText(),/80.*16 owned/s);
    assert.match(await page.locator(".den-sheet").innerText(),/XP \(26\) resets to 0/);
    assert.equal(await page.getByRole("button",{name:"Confirm evolution"}).count(),0);
    assert.equal(await page.evaluate(()=>qa.calls.filter(x=>x[0].endsWith("/evolve")).length),0);
    await context.close();
  }

  {
    const {page,context}=await pageFor(320,base(false));
    await page.getByRole("heading",{name:"Your den is quiet"}).waitFor();
    await page.getByRole("button",{name:"Open Adoption Center"}).click();
    await page.getByRole("button",{name:/View Dark Husky Pup/}).click();
    assert.match(await page.locator(".adopt-evolution").innerText(),/Dark Husky Alpha.*Requires level 6/s);
    await page.getByRole("button",{name:"← Companions"}).click();
    await page.getByRole("button",{name:/View Husky Pup/}).click();
    assert.equal(await page.locator(".adopt-evolution").count(),0);
    await page.getByRole("button",{name:"Close Adoption Center"}).click();
    await page.getByRole("heading",{name:"Your den is quiet"}).waitFor();
    await context.close();
  }
  {
    const lacks=ready();lacks.pets["pup-id"].evolution.ready=false;
    lacks.pets["pup-id"].evolution.blockedReason="NOT_ENOUGH_MATERIALS";
    lacks.pets["pup-id"].evolution.costs[0].available=10;
    const {page,context}=await pageFor(360,lacks);
    await page.getByRole("button",{name:"View evolution path"}).click();
    assert.match(await page.locator(".den-sheet").innerText(),/still need some materials/);
    assert.equal(await page.getByRole("button",{name:"Confirm evolution"}).count(),0);
    await context.close();
  }
  {
    const {page,context}=await pageFor(390,ready(),{inset:true,video:!!output});
    await page.getByRole("heading",{name:"Dark Husky Pup"}).waitFor();
    await snap(page,"companion-den-after-390.png");
    await page.locator(".den-collection [data-row=second-id]").click();
    await page.getByRole("heading",{name:"Husky Pup",exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>qa.calls.filter(x=>x[0].endsWith("/set")).length),0,"browsing must not equip");
    await page.getByRole("button",{name:"Set active companion"}).click();
    assert.equal(await page.evaluate(()=>qa.state.activePetId),"second-id");
    await page.getByRole("button",{name:"Feed companion"}).click();
    await page.getByText("Action confirmed.").waitFor();
    assert.equal(await page.evaluate(()=>qa.state.pets["second-id"].xp),5);
    await page.locator(".den-collection [data-row=pup-id]").click();
    await page.getByRole("button",{name:"Set active companion"}).click();
    await page.getByRole("button",{name:"Add STR"}).click();
    await page.getByText("1 point ready").waitFor();
    await page.getByRole("button",{name:"Ghost Relay equipped"}).click();
    assert.equal(await page.evaluate(()=>qa.echoPet),"pup-id");
    await page.getByRole("button",{name:"Arena passives"}).click();
    assert.deepEqual(await page.evaluate(()=>({id:qa.arena.petId,tab:qa.arena.tab})),{id:"pup-id",tab:"passives"});
    await page.evaluate(()=>qa.arena.onReturn());
    await page.getByRole("button",{name:"Review evolution"}).click();
    await snap(page,"companion-den-review-390.png");
    assert.equal(await page.locator(".den-compare").evaluate(el=>[...el.querySelectorAll("figure")].every(figure=>{
      const picture=figure.querySelector("img").getBoundingClientRect();
      const caption=figure.querySelector("figcaption").getBoundingClientRect();
      return picture.bottom <= caption.top;
    })),true,"art and form labels do not overlap");
    await page.evaluate(()=>{ qa.mode="held"; });
    const confirm=page.getByRole("button",{name:"Confirm evolution"});
    await confirm.click();
    assert.equal(await confirm.isDisabled(),true);
    await confirm.evaluate(el => el.click());
    assert.equal(await page.evaluate(()=>qa.calls.filter(x=>x[0].endsWith("/evolve")).length),1,"no duplicate in-flight mutation");
    assert.equal(await page.locator(".den-reveal").count(),0,"no early success");
    assert.equal(await page.evaluate(()=>qa.invitations),0);
    await page.waitForFunction(()=>typeof qa.delay==="function");
    await page.evaluate(()=>qa.delay());
    await page.getByText("EVOLUTION CONFIRMED",{exact:true}).waitFor();
    assert.equal(await page.locator(".den-reveal").count(),1);
    assert.deepEqual(await page.evaluate(()=>[qa.invitations,qa.invitedPet]),[1,"pup-id"]);
    assert.equal(await page.locator("#mypetsModal .panel").evaluate(el=>el.scrollTop),0);
    const revealBox=await page.locator(".den-reveal .den-stage").boundingBox();
    assert.ok(revealBox.y>=49 && revealBox.y+revealBox.height<=780,"entire new form is visible during the reveal");
    assert.match(await page.locator(".den-confirmed").innerText(),/3 → 6 \(\+3\)/);
    const proof = page.getByRole("group",{name:"Confirmed companion forms"});
    assert.equal(await proof.getByRole("img",{name:"Dark Husky Pup"}).getAttribute("src"), new URL(colors.pup,origin).href);
    assert.equal(await proof.getByRole("img",{name:"Dark Husky Alpha"}).getAttribute("src"), new URL(colors.evolved,origin).href);
    for (const width of [320,360,390,430]) {
      await page.setViewportSize({width,height:780});
      assert.equal(await proof.evaluate(pair => {
        const bounds=pair.getBoundingClientRect();
        return bounds.width<=innerWidth && Array.from(pair.querySelectorAll("figure")).every(fig=>{
          const img=fig.querySelector("img").getBoundingClientRect(), caption=fig.querySelector("figcaption").getBoundingClientRect();
          return img.bottom<=caption.top && caption.left>=bounds.left && caption.right<=bounds.right;
        });
      }),true);
    }
    await page.setViewportSize({width:390,height:780});
    if (output) await page.waitForTimeout(950);
    await snap(page,"companion-den-confirmed-390.png");
    await page.getByRole("button",{name:"Continue",exact:true}).click();
    await page.getByText("Evolved form · Trickster",{exact:false}).waitFor();
    await page.getByRole("button",{name:"Close",exact:true}).click();
    await page.getByRole("button",{name:"My Pets",exact:true}).click();
    await page.getByRole("heading",{name:"Dark Husky Alpha",exact:true}).waitFor();
    assert.equal(await page.locator(".den-reveal,.den-confirmed").count(),0,"no replay on reopening");
    await context.close();
    if (output) console.log("QA video",await page.video().path());
  }
  for (const mode of ["stale","recovery","lost","still","lite"]) {
    const opts={reducedMotion:mode==="still"?"reduce":"no-preference",lite:mode==="lite"};
    const {page,context}=await pageFor(390,ready(),opts);
    await page.getByRole("button",{name:"Review evolution"}).click();
    await page.evaluate(mode=>{qa.mode=mode;},mode);
    await page.getByRole("button",{name:"Confirm evolution"}).click();
    if (mode==="stale") {
      await page.getByText("Your companion’s details changed.",{exact:false}).waitFor();
      assert.equal(await page.locator(".den-reveal").count(),0);
    } else if (mode==="lost" || mode==="recovery") {
      await page.getByText("The result is not confirmed yet.",{exact:false}).waitFor();
      if (mode==="recovery") await page.evaluate(()=>{qa.mode="fresh";});
      await page.getByRole("button",{name:"Check evolution status"}).click();
      if (mode==="lost") {
        await page.getByText("Evolution was already confirmed.",{exact:false}).waitFor();
        assert.equal(await page.locator(".den-reveal,.den-confirmed").count(),0);
      } else await page.getByText("EVOLUTION CONFIRMED",{exact:true}).waitFor();
      const calls=await page.evaluate(()=>qa.calls.filter(x=>x[0].endsWith("/evolve")).map(x=>x[1]));
      assert.deepEqual(calls[0],calls[1],"retry reuses the exact request ID and quote");
    } else {
      await page.getByText("EVOLUTION CONFIRMED",{exact:true}).waitFor();
      assert.equal(await page.locator(".den-stage").evaluate(e=>getComputedStyle(e,"::after").animationName),"none");
      assert.equal(await page.locator(".den-hero .den-art").evaluate(e=>getComputedStyle(e).animationName),"none");
    }
    assert.equal(await page.evaluate(()=>qa.invitations),["stale","lost"].includes(mode)?0:1);
    await context.close();
  }
  for (const spriteUrl of ["/qa-control.svg","/missing-sheet.webp"]) {
    const roster=base();
    const pet=roster.pets["pup-id"];
    pet.spriteSheetUrl=spriteUrl;
    pet.sprite={frameW:128,frameH:128,cols:1,fps:1,rows:{idle:0}};
    const {page,context}=await pageFor(390,roster);
    const sprite=page.locator(".den-animated");
    await sprite.waitFor();
    await page.waitForFunction(want => {
      const sprite=document.querySelector(".den-animated");
      return want ? sprite?.__petSprite?.ready : sprite?.__petSprite?.failed;
    },spriteUrl.includes("qa-control"));
    const box=await sprite.boundingBox();
    const stage=await page.locator(".den-stage").boundingBox();
    assert.ok(box.y>=stage.y && box.y+box.height<=stage.y+stage.height,"sprite box is inside the hero stage");
    if (spriteUrl.includes("missing")) {
      const original=page.locator(".den-stage .den-art > .petImg");
      await original.waitFor();
      assert.equal(await original.evaluate(el=>getComputedStyle(el).visibility),"visible");
    }
    await context.close();
  }
  {
    const unavailable=base();
    unavailable.pets["pup-id"].icon="/no-art.png";
    const {page,context}=await pageFor(390,unavailable);
    await page.locator(".den-stage .den-art-fallback").waitFor();
    await page.getByRole("heading",{name:"Dark Husky Pup"}).waitFor();
    await context.close();
  }
  for (const [width,source,target,name,adult,archetype] of [
    [320,"defaultpup","default_alpha","Default Pup","Default Alpha","feral"],
    [360,"icywolf","icywolf_alpha","Icy Wolf","Icy Wolf Alpha","mystic"],
    [390,"rustypup","rustfang","Rusty Pup","Rustfang","feral"],
    [430,"defaultpup","default_alpha","Default Pup","Default Alpha","feral"],
  ]) {
    const roster=base();
    const pet=roster.pets["pup-id"];
    pet.type=source;
    pet.name=name;
    pet.arena_type=archetype;
    pet.arena_label=archetype[0].toUpperCase()+archetype.slice(1);
    pet.evolution.requiredLevel=15;
    pet.evolution.costs=[{key:"bones",label:"Bones",amount:50_000,available:16},{key:"scrap",label:"Scrap",amount:500,available:2},{key:"rune_dust",label:"Rune Dust",amount:75,available:0}];
    pet.icon=source==="defaultpup" ? "https://res.cloudinary.com/dnjwvxinh/image/upload/pets/defaultpup.png" : (art ? `/qa-art/${source}.png` : colors.pup);
    pet.evolution.target={name:adult,type:target,icon:`https://res.cloudinary.com/dnjwvxinh/image/upload/pets/${target}.png`};
    const {page,context}=await pageFor(width,roster,{inset:true});
    await page.getByRole("button",{name:"View evolution path"}).click();
    const img=page.locator(".den-compare figure:last-child img");
    await img.evaluate(el=>el.decode());
    assert.match(await img.getAttribute("src"),new RegExp(`/images/pet_progression/v1/${target}[.]webp$`));
    assert.equal(await img.evaluate(el=>el.naturalWidth),384);
    if (width===390) await snap(page,"production-catalog-rusty-comparison-390.png");
    await page.getByRole("button",{name:"Back",exact:true}).click();
    await page.locator(".den-collection [data-row=second-id]").click();
    assert.equal(await page.locator(".den-stage img").getAttribute("src").then(v=>new URL(v,origin).pathname),colors.starter);
    assert.equal(await page.getByRole("button",{name:"View evolution path"}).count(),0);
    await context.close();
  }
  for (const [width,level,bones,scrap,can] of [
    [320,1,0,0,false],[360,9,400,50,false],[390,10,399,50,false],[430,12,400,50,true]
  ]) {
    const roster=base();
    const pet=roster.pets["pup-id"];
    Object.assign(pet,{type:"husky",name:"Husky Pup",level,xp:19,xp_needed:level*20,icon:colors.starter});
    Object.assign(pet.evolution,{
      requiredLevel:10, target:{type:"husky_alpha",name:"Husky Alpha",icon:"https://app.alphahusky.win/images/pet_progression/v1/husky_alpha.webp"},
      ready:can,blockedReason:can?"":level<10?"LEVEL_REQUIRED":"INSUFFICIENT_MATERIALS",
      costs:[{key:"bones",label:"Bones",amount:400,available:bones},{key:"scrap",label:"Scrap",amount:50,available:scrap}],
      stats:[{key:"str",before:1,after:2}],passive:null
    });
    const adopted=roster.pets["second-id"];
    Object.assign(adopted,{type:"defaultpup",name:"Default Pup",icon:"https://res.cloudinary.com/dnjwvxinh/image/upload/pets/defaultpup.png"});
    const {page,context}=await pageFor(width,roster,{inset:true});
    if (level<10) await page.getByText(/apply XP earned in Shadow Spar/).waitFor();
    await page.getByRole("button",{name:can?"Review evolution":"View evolution path"}).click();
    const preview=page.locator(".den-compare figure:last-child img");
    assert.equal(await preview.getAttribute("src"),"/images/pet_progression/v1/husky_alpha.webp");
    assert.equal(await preview.evaluate(async img=>{await img.decode();return img.naturalWidth}),512);
    assert.match(await page.locator(".den-sheet").innerText(),/Required level: 10/);
    assert.match(await page.locator(".den-sheet").innerText(),/400.*50/s);
    assert.doesNotMatch(await page.locator(".den-sheet").innerText(),/Rune Dust|Arena passive:/);
    assert.equal(await page.getByRole("button",{name:"Confirm evolution"}).count(),Number(can));
    assert.equal(await page.evaluate(()=>qa.calls.filter(x=>x[0].endsWith("/evolve")).length),0);
    await page.getByRole("button",{name:"Back",exact:true}).click();
    await page.locator(".den-collection [data-row=second-id]").click();
    assert.equal(await page.locator(".den-stage img").getAttribute("src"),"/images/pet_progression/v1/defaultpup.webp");
    await context.close();
  }
  if (output) {
    const {page,context}=await pageFor(390,ready(),{before:true,inset:true});
    await page.getByText("Dark Husky Pup",{exact:true}).waitFor();
    await snap(page,"companion-den-before-390.png");
    await context.close();
  }
  assert.deepEqual(errors,[]);
  console.log("PASS real Companion Den and Adoption modules: controlled fixture only, 320/360/390/430 + desktop, auth transport separate, no production requests");
} finally { await browser.close();await new Promise(done=>server.close(done)); }
