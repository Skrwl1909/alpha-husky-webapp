/** Mobile visual/contract QA through real production bundles, with deterministic API fixtures. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import fs from "node:fs/promises";
import {createServer} from "node:http";
import {extname,resolve,sep} from "node:path";
import {gunzipSync} from "node:zlib";
import {chromium} from "playwright";

const BASE="59834adc3c29daf5a7099367efafa6a492d01a95";
const root=process.cwd(), out=process.env.HALL_QA_SHOTS;
const dto=JSON.parse(gunzipSync(await fs.readFile("tools/fixtures/tactical-arena-v1-browser.json.gz")));
const targets=["/js/tactical_ops.js","/js/boot_loaders.js","/js/arena.js","/css/tactical_arena_v1.css","/css/pet_arena.css"];
const base=new Map(targets.map(p=>[p,execFileSync("git",["show",BASE+":"+p.slice(1)],{maxBuffer:12*1024*1024})]));
const rivals=[{id:"sample",name:"Aurora Frostward",training:false,composition:["Howler","CNC","Shadow"]}];
const rows=[856,123,-4,-5].map((points,i)=>({position:i+1,name:["Lodowy Strażnik z Północnej Puszczy","Hawke <b>","You","Nivalis"][i],
  points,wins:4-i,losses:i,you:i===2,challenge:i===1?rivals[0]:null}));
const mime={".html":"text/html",".js":"application/javascript",".css":"text/css",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg"};
const qaShell=(mode)=>`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:system-ui,sans-serif;background:#131e2b;color:#fff}</style><div id="app"><button id="open">Open Arena</button></div>
<script src="${mode==="pet"?"/js/pet_sprite.js":"/js/tactical_ops.js"}"></script>${mode==="pet"?'<script src="/js/boot_loaders.js"></script>':""}
<script>window.apiPost=async (path,body)=>{
  const r=await fetch("/__api"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{})});
  const data=await r.json();if(!r.ok)throw Object.assign(new Error("test_api"),{status:r.status,data});return data;};
${mode==="pet"?'window.AHBootLoaders.init({apiPost});document.querySelector("#open").onclick=async()=>{await window.ensureArenaLoaded(); await window.Arena.open()};':'TacticalOps.init({apiPost});TacticalOps.open();'}</script>`;

const server=createServer(async(req,res)=>{
  try{
    const u=new URL(req.url,"http://localhost"); const p=u.pathname;
    if(p==="/"){
      res.writeHead(200,{"content-type":"text/html"}).end(qaShell(u.searchParams.get("mode")));return;
    }
    if(p.startsWith("/__api/")){
      const endpoint=p.slice(6);
      const template=dto.find(f=>f.path===endpoint)?.result;
      const result=template?structuredClone(template):{ok:true};
      if(endpoint==="/webapp/tactical-arena/state"){
        result.leaderboard={rows,self:rows[2]};result.competition={build:{savedSquadIds:null,published:null},history:[]};result.opponents.push(...rivals);
      }
      if(endpoint==="/webapp/pet-arena/state"){
        Object.assign(result,{rankingAvailable:true,pets:[{id:"ash",name:"Ash",species:"husky_alpha",archetype:"feral",level:10}],selectedPetId:"ash",equippedPetId:"ash",resources:{},passives:[],queue:null,freeLeft:2,rank:{name:"Scout",points:-4,wins:2,losses:2}});
      }
      if(endpoint==="/webapp/pet-arena/ranking")Object.assign(result,{rows,self:rows[2]});
      res.writeHead(200,{"content-type":"application/json"}).end(JSON.stringify(result));return;
    }
    const full=resolve(root,"."+p); if(!full.startsWith(root+sep)){res.writeHead(403).end();return;}
    const data=req.headers["x-hall-baseline"]==="1"&&base.has(p)?base.get(p):await fs.readFile(full);
    res.writeHead(200,{"content-type":mime[extname(p)]||"application/octet-stream"}).end(data);
  }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const url="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
if(out)await fs.mkdir(out,{recursive:true});
try{
  for(const width of [320,390,430])for(const mode of ["tactical","pet"])for(const build of ["before","after"]){
    const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true,reducedMotion:"reduce",extraHTTPHeaders:{"x-hall-baseline":build==="before"?"1":"0"}});
    page.setDefaultTimeout(8000);
    const art=[];
    await page.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
    page.on("response",r=>{if(r.url().includes("/images/arena_ranking/v1/"))art.push([r.url().split("/").pop(),r.status()]);});
    await page.goto(url+"/?mode="+mode);
    if(mode==="tactical"){
      await page.getByRole("button",{name:"Browse Challenges",exact:true}).tap();
      await page.getByRole("button",{name:"Open Tactical Arena",exact:true}).tap();
    }else await page.getByRole("button",{name:"Open Arena",exact:true}).tap();
    assert.equal(art.length,0,"Do not request podium art while outside rankings");
    await page.getByRole("button",{name:mode==="pet" && build==="after"?"Leaderboard":"Ranking",exact:true}).tap();
    const list=page.getByRole("list",{name: mode==="tactical"?"Top 3":"Top three",exact:true});
    await list.waitFor();
    assert.equal(await list.locator("li").count(),3);
    assert.match(await list.textContent(),/856 pts[\s\S]*123 pts[\s\S]*-4 pts/);
    assert.match(await list.textContent(),/Hawke <b>/,"Keep untrusted text escaped");
    const champion=list.locator('li').first().locator("strong");
    assert.equal(await champion.textContent(),rows[0].name,"Preserve the full long player name");
    assert.ok(await champion.evaluate(el=>el.scrollWidth<=el.clientWidth),"Name wraps inside the podium");
    assert.ok(await champion.evaluate(el=>{
      const range=document.createRange();range.selectNodeContents(el);
      const box=el.closest("li").getBoundingClientRect(),contents=range.getBoundingClientRect();
      return contents.top>=box.top&&contents.bottom<=box.bottom&&getComputedStyle(el).overflowY==="visible";
    }),"No clipped name lines");
    const selector=mode==="tactical"?".t-arena-ranking":"[data-pa-ranking]";
    assert.match(await page.locator(selector).textContent(),/-5 pts/);
    assert.equal(await list.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
    if(mode==="tactical") assert.ok((await list.getByRole("button",{name:"Challenge Hawke <b>"}).boundingBox())?.height>=44);
    else assert.ok((await page.getByRole("button",{name:"Go to matchmaking"}).boundingBox())?.height>=44);
    if(build==="after"){
      await page.getByRole("heading",{name:"Hall of Champions",exact:true}).waitFor();
      await page.waitForFunction(sel=>["gold","silver","bronze"].every((id,i)=>
        getComputedStyle(document.querySelector(sel).children[i],"::before").backgroundImage.includes(id+".webp")),
        mode==="tactical"?".t-arena-podium":".pa-podium");
      const stageHeight=await list.locator("li").evaluateAll(xs=>xs.map(x=>parseFloat(getComputedStyle(x,"::before").height)));
      assert.ok(stageHeight[0]>=stageHeight[1]+12&&stageHeight[0]>=stageHeight[2]+12,"Gold monument gets the tallest stage");
      assert.ok(stageHeight[0]>=width*(mode==="tactical"?.25:.20),"Monument uses the available mobile height");
      if(mode==="tactical"){
        const stageGeometry=await list.locator("li").evaluateAll(xs=>xs.map(x=>x.getBoundingClientRect().top+parseFloat(getComputedStyle(x,"::before").height)));
        assert.ok(Math.max(...stageGeometry)-Math.min(...stageGeometry)<=1,"All Tactical monuments stand on the same presentation baseline");
      }
      const slots=await list.locator("li").evaluateAll(xs=>xs.map(x=>x.getBoundingClientRect().left));
      assert.ok(slots[1]<slots[0]&&slots[0]<slots[2],"Confirm classic silver / gold / bronze position");
      await page.waitForLoadState("networkidle");
      assert.deepEqual(art.sort(),[["bronze.webp",200],["gold.webp",200],["silver.webp",200]]);
    }else{
      assert.equal(await page.getByRole("heading",{name:"Hall of Champions",exact:true}).count(),0);
      assert.equal(art.length,0);
    }
    if(out)await page.screenshot({path:resolve(out,`${mode}-${width}-${build}.png`)});
    await page.close();
    console.log("PASS Hall "+mode+" "+width+" "+build);
  }
}finally{await browser.close();server.close();}
