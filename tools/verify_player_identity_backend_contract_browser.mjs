/** Real Arena frontend consumes the reviewed and exact-old BE HTTP handler output.
 * Generate the two loopback JSON files with export_player_identity_pet_contract.py.
 * Navigation/availability setup is an isolated fixture; no production service calls. */
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {createServer} from "node:http";
import {join} from "node:path";
import {chromium} from "playwright";

const variants = ["legacy","current","legacy-frontend"];
const oldArena=execFileSync("git",["show","5328957fde633fbf224a05640a256143376e9108:js/arena.js"]);
const dtos = Object.fromEntries(await Promise.all(variants.map(async (variant,i) =>
  [variant,JSON.parse(await readFile(process.argv[Math.min(i,1)+2],"utf8"))])));
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <button id="open">Open Arena</button>
  <script src="/js/player_identity_art.js"></script><script src="/js/player_appearance.js"></script>
  <script src="/js/pet_sprite.js"></script><script src="/js/arena.js"></script><script>
  Arena.init({apiPost:async(path,body)=>(await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body??{})})).json()});
  document.querySelector("#open").onclick=()=>Arena.open();
  </script>`;
const staticAllow = /^\/(?:js\/(?:arena|pet_sprite|player_appearance|player_identity_art)\.js|css\/pet_arena\.css|(?:assets\/player_identity|images\/(?:arena_ranking|pet_arena|pet_progression|pet_motion))\/[\w/-]+\.(?:webp|svg))$/;
const server = createServer(async (req,res) => {
  const path = new URL(req.url,"http://127.0.0.1").pathname;
  try {
    if(path==="/")return res.setHeader("Content-Type","text/html; charset=utf-8").end(html);
    if(!staticAllow.test(path))throw Error("not fixture static");
    const f=path.slice(1), type=f.endsWith(".webp")?"image/webp":f.endsWith(".svg")?"image/svg+xml":f.endsWith(".css")?"text/css":"application/javascript";
    return res.setHeader("Content-Type",type).end(await readFile(join(".",f)));
  } catch {return res.writeHead(404).end();}
});
await new Promise(done=>server.listen(0,"127.0.0.1",done));
const origin="http://127.0.0.1:"+server.address().port;
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
  for(const width of [320,390,430]){
    for(const variant of variants){
      const b=dtos[variant], current=variant==="current";
      const rival=b.ranking.rows.find(row=>!row.you && row.challengeSelector);
      assert.ok(rival);
      // The signed expiry remains the HTTP result's expiry; regenerate if stale.
      assert.ok(b.named.ranked.expiresAt>Math.floor(Date.now()/1000),"regenerate the expiring loopback HTTP response");
      const side={id:"fixture-pet",species:"icywolf",name:"Icy Wolf",archetype:"feral",level:10};
      const mutations=[], calls=[], failures=[];
      const page=await browser.newPage({viewport:{width,height:820},isMobile:true,hasTouch:true,reducedMotion:"reduce"});
      page.setDefaultTimeout(6000);
      page.on("pageerror",err=>failures.push(err.message));
      await page.route("**/*",async route=>{
        const url=new URL(route.request().url());
        if(url.origin!==origin)return route.abort();
        if(variant==="legacy-frontend" && url.pathname==="/js/arena.js")return route.fulfill({body:oldArena,contentType:"application/javascript"});
        if(!url.pathname.startsWith("/webapp/pet-arena/"))return route.continue();
        const action=url.pathname.slice("/webapp/pet-arena/".length), body=route.request().postDataJSON();
        calls.push([action,body]);
        if(!["state","async/defense","ranking","async/preview","async/discover","async/history"].includes(action)){
          mutations.push(action); return route.fulfill({json:{ok:false}});
        }
        let wire={
          "state":{ok:true,pets:[side],passives:[],equippedPetId:side.id,selectedPetId:side.id,rankingAvailable:true,available:true},
          "async/defense":{ok:true,mode:"automatic",defense:null},
          "ranking":b.ranking, "async/history":{ok:true,history:[]},
          "async/discover":{ok:true,rivals:[b.anonymous],nextCursor:null}
        }[action];
        if(action==="async/preview"){
          assert.equal(body.mode,"ranked");
          if(body.rankSelector!==undefined)assert.equal(body.rankSelector,rival.challengeSelector);
          else assert.equal(body.rival,b.anonymous.rival);
          wire=body.rankSelector?b.named:b.anonymous;
        }
        await route.fulfill({json:wire});
      });
      await page.goto(origin);
      await page.getByRole("button",{name:"Open Arena"}).click();
      const dialog=page.getByRole("dialog",{name:"Pet Arena"});
      const click=name=>dialog.getByRole("button",{name,exact:true}).click();
      await click("Find opponent");
      await click("Browse ranked rivals");
      const champion=dialog.getByRole("button",{name:"Preview challenge against "+rival.name,exact:true});
      await champion.waitFor();
      assert.equal(await champion.locator(".pa-owner-avatar").count(),current?1:0);
      if(current){
        const asset=champion.locator(".pa-owner-avatar");
        assert.match(await asset.getAttribute("src"),/lunarhowl-avatar\.webp$/);
        await asset.evaluate(i=>i.decode());
      }
      await champion.click();
      await dialog.getByRole("button",{name:"Start ranked battle",exact:true}).waitFor();
      assert.equal(await dialog.locator(".pa-owner-avatar").count(),current?1:0);
      await click("Back to Leaderboard");
      await click("Browse anonymous companions");
      await click("Check ranked challenge");
      await dialog.getByRole("button",{name:"Start ranked battle",exact:true}).waitFor();
      assert.equal(await dialog.locator(".pa-owner-avatar").count(),0);
      assert.equal(calls.filter(([action])=>action==="async/preview").length,2);
      assert.deepEqual(mutations,[]);
      assert.deepEqual(failures,[]);
      await page.close();
    }
    console.log("PASS "+width+"px: new/new, new/old and old/new against real local BE ranking and named/anonymous previews; no writes.");
  }
} finally{
  await browser?.close();
  await new Promise(done=>server.close(done));
}
