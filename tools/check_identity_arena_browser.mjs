import assert from "node:assert/strict";
import {createServer} from "node:http";
import {execFileSync} from "node:child_process";
import {readFile, mkdir} from "node:fs/promises";
import {join} from "node:path";

const root = process.env.IDENTITY_ROOT || ".";
const assetsRoot = process.env.IDENTITY_ASSETS_ROOT || root;
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
  <button id="open">Open Arena</button>
  <script src="/js/player_identity_art.js"></script><script src="/js/player_appearance.js"></script>
  <script src="/js/pet_sprite.js"></script><script src="/js/arena.js"></script>
  <script>Arena.init({apiPost:async(path,body)=>{const r=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body??{})});return r.json()}});
    document.getElementById("open").onclick=()=>Arena.open();</script>`;
const allowed = /^\/(?:js\/(?:arena|pet_sprite|player_appearance|player_identity_art)\.js|css\/pet_arena\.css|(?:assets\/player_identity|images\/(?:arena_ranking|pet_arena|pet_progression|pet_motion))\/[\w/-]+\.(?:webp|svg))$/;
const app=createServer(async(req,res)=>{
  const path=new URL(req.url,"http://localhost").pathname;
  if (path === "/") return res.setHeader("content-type","text/html; charset=utf-8").end(html);
  if (!allowed.test(path)) { res.statusCode=404; return res.end(); }
  try {
    const file = path.slice(1);
    const sourceRoot = file==="js/player_appearance.js" ? root :
      file==="js/player_identity_art.js" || file.startsWith("assets/player_identity/") ? assetsRoot : ".";
    const body = await readFile(join(sourceRoot,file));
    const type = path.endsWith(".webp") ? "image/webp" : path.endsWith(".svg") ? "image/svg+xml"
      : path.endsWith(".css") ? "text/css" : "application/javascript";
    return res.setHeader("content-type",type).end(body);
  } catch (_) { res.statusCode=404; return res.end(); }
});
await new Promise(resolve=>app.listen(0,"127.0.0.1",resolve));
const origin="http://127.0.0.1:"+app.address().port;
const baseline = process.env.IDENTITY_BASELINE;
const baselineFiles = baseline ? Object.fromEntries(["/js/arena.js","/css/pet_arena.css"].map(path=>
  [path, execFileSync("git",["show",baseline+":"+path.slice(1)])])) : {};
const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
const browser=await chromium.launch({headless:true, ...(executablePath ? {executablePath} : {})});
const selector="d".repeat(96), rival="a".repeat(32), revision="b".repeat(32), battle="c".repeat(32);
const pet={species:"icywolf_alpha",archetype:"mystic",level:10,maxHp:20};
const rank=(name,position,metadata={})=>({name,position,points:100-position,wins:5,losses:3,you:false,...metadata});
const output=process.env.IDENTITY_SCREENSHOTS;
if (output) await mkdir(output,{recursive:true});
try {
  for (const width of [320,390,430]) {
    const measured={};
    for (const variant of ["current","legacy",...(baseline?["baseline"]:[])]) {
      const legacy = variant === "legacy";
      const page=await browser.newPage({viewport:{width,height:820},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
      const writes=[], errors=[];
      page.setDefaultTimeout(9000);
      page.on("pageerror",err=>errors.push(err.message));
      await page.route("**/*",async route=>{
        const url=new URL(route.request().url());
        if (url.origin!==origin) return route.abort();
        if (variant === "baseline" && baselineFiles[url.pathname]) return route.fulfill({
          contentType:url.pathname.endsWith(".css")?"text/css":"application/javascript", body:baselineFiles[url.pathname]
        });
        if (!url.pathname.startsWith("/webapp/pet-arena/")) return route.continue();
        const action=url.pathname.slice("/webapp/pet-arena/".length), body=route.request().postDataJSON()||{};
        if (/queue$|start$|withdraw$|register$/.test(action)) writes.push({action,body});
        const cards=[
          rank("@FrostboundChampionWithALongName",1,{challengeSelector:selector,...(!legacy?{ownerIdentity:{skinKey:"frostborn"},companion:{species:"husky_alpha",level:10}}:{})}),
          rank("@ArchiveRival",2),
          rank("@OtherChampion",3,!legacy?{ownerIdentity:{skinKey:"default"},companion:{species:"icywolf_alpha",level:10}}:{}),
          rank("@UnknownSkin",4,!legacy?{ownerIdentity:{skinKey:"unknown_skin",avatarUrl:"/images/pet_progression/v1/husky_alpha.webp"}}:{})
        ];
        const rivalCard={rival,revision,...pet,stats:{},...(!legacy?{ownerIdentity:{skinKey:"frostborn"}}:{})};
        const dto={
          "state":{pets:[{...pet,id:"pet",name:"Icy Wolf Alpha"}],passives:[],selectedPetId:"pet",equippedPetId:"pet",available:true,rankingAvailable:true,freeLeft:2,canQueue:true},
          "ranking":{rows:cards,self:null},
          "async/defense":{mode:"automatic",defense:{...pet,stats:{}}},
          "async/discover":{rivals:[rivalCard],nextCursor:null},
          "async/history":{history:[{battle,role:"defense",winner:"defender",unranked:false}]},
          "async/replay":{battle,role:"defense",unranked:false,result:{
            winner:"defender",reason:"ko",combatants:{attacker:{...pet,species:"husky_alpha"},defender:pet},
            steps:[{who:"enemy",dmg:20,playerHp:0,enemyHp:20,playerHpMax:20,enemyHpMax:20}]}},
          "async/preview":{...rivalCard,attackerRevision:"e".repeat(64),
            ranked:{available:true,ticket:"f".repeat(80),expiresAt:Math.floor(Date.now()/1000)+30}}
        }[action];
        if (action === "async/preview") assert.deepEqual(body.mode,"ranked");
        if (!dto) throw Error("unexpected call: "+action);
        return route.fulfill({json:{ok:true,...dto}});
      });
      const probe=page.waitForResponse(r=>r.url().endsWith("/async/defense"));
      await page.goto(origin); await page.getByRole("button",{name:"Open Arena"}).click(); await probe;
      const d=page.getByRole("dialog",{name:"Pet Arena"});
      const click=name=>d.getByRole("button",{name,exact:true}).click();
      await click("Find opponent"); await click("Browse ranked rivals");
      const champion=d.getByRole("button",{name:"Preview challenge against @FrostboundChampionWithALongName",exact:true});
      await champion.waitFor();
      assert.equal(await d.locator(".pa-owner-avatar").count(),legacy?0:2);
      assert.equal(await d.locator("[data-pa-podium-art] img").count(),legacy?0:2);
      if (!legacy) {
        await d.locator(".pa-podium [data-pa-podium-art] img, .pa-podium .pa-owner-avatar").evaluateAll(
          imgs=>Promise.all(imgs.map(async img=>{
            await img.decode();
            const frame=img.closest(".pa-podium-companion");
            if (frame && img.getBoundingClientRect().bottom > frame.getBoundingClientRect().bottom + 2)
              throw Error("companion exceeds its podium box");
            if (!img.naturalWidth || !img.naturalHeight || img.getBoundingClientRect().height < 10)
              throw Error("undecoded or invisible podium art: "+img.src);
          })));
        assert.match(await champion.locator(".pa-owner-avatar").getAttribute("src"),/frostborn.*\.webp$/);
        assert.match(await champion.locator("[data-pa-podium-art] img").getAttribute("src"),/husky_alpha\.webp$/);
        assert.match(await d.locator('[data-place="3"] [data-pa-podium-art] img').getAttribute("src"),/icywolf_alpha\.webp$/);
        assert.equal(await champion.getByText("Husky Alpha",{exact:true}).count(),1);
        measured[variant]=await d.locator(".pa-podium").evaluate(stage=>{
          const heading=stage.parentElement.querySelector(".pa-rank-heading").getBoundingClientRect();
          return [...stage.querySelectorAll(".pa-podium-slot:has(.pa-podium-companion)")].map(slot=>{
            const rect=sel=>slot.querySelector(sel).getBoundingClientRect();
            const font=sel=>Number.parseFloat(getComputedStyle(slot.querySelector(sel)).fontSize);
            const companion=rect("[data-pa-podium-art] img");
            return {place:slot.dataset.place, artHeight:companion.height, avatarHeight:rect(".pa-owner-avatar").height,
              clearsHeading:companion.top>=heading.bottom, scorePx:font(".pa-rank-points"),
              companionNameFits:slot.querySelector(".pa-podium-companion-name").scrollWidth<=rect(".pa-podium-companion-name").width+1};
          });
        });
        if (variant==="current") for (const row of measured[variant]) {
          assert(row.artHeight >= row.avatarHeight * 2.6 && row.clearsHeading,JSON.stringify(row));
          assert(row.scorePx>=12 && row.companionNameFits,JSON.stringify(row));
        }
      }
      assert((await champion.boundingBox()).height>=44);
      assert.equal(await d.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
      assert.equal(await d.locator(".pa-podium").evaluate(el=>el.scrollWidth<=el.clientWidth),true);
      if (output) await page.screenshot({path:join(output,`pet-arena-identity-${variant}-${width}.png`)});
      await champion.click(); await d.getByRole("button",{name:"Start ranked battle",exact:true}).waitFor();
      assert.equal(await d.locator(".pa-owner-avatar").count(),legacy?0:1);
      await click("Back to Leaderboard");
      await click("Browse anonymous companions"); await click("Check ranked challenge");
      await d.getByRole("button",{name:"Start ranked battle",exact:true}).waitFor();
      assert.equal(await d.locator(".pa-owner-avatar").count(),0); // Even if mistakenly present in an anonymous DTO.
      await click("Battle History"); await click("Watch replay");
      await d.locator(".pa-combatants").waitFor();
      assert.equal(await d.locator(".pa-owner-avatar").count(),0); // No current-profile enrichment into history.
      assert.deepEqual(writes,[]); assert.deepEqual(errors,[]);
      await page.close();
    }
    if (baseline) {
      for (const row of measured.current) {
        const previous=measured.baseline.find(x=>x.place===row.place);
        assert(previous && row.artHeight>=previous.artHeight*1.1, JSON.stringify({width,row,previous}));
      }
      console.log("PLAYER_IDENTITY_PODIUM_METRICS",JSON.stringify({width,...measured}));
    }
  }
  console.log("PLAYER_IDENTITY_PET_ARENA PASS Chromium 320/390/430; named ranking/preview, companion art, anonymous privacy, historical replay, legacy fallback; zero mutations.");
} finally { await browser.close(); await new Promise(r=>app.close(r)); }
