import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {chromium} from "playwright";
const catalog=JSON.parse(await readFile("tools/fixtures/reward_catalog_v1.json","utf8"));
const pool=catalog.offers.find(x=>x.id.endsWith(":equipment-roll"));
const reward=pool.grants[0].rewardId;
const cfg={baseCost:5,refineCost:2,pityTrigger:5,uncommonBase:.2,uncommonRefineAdd:.05,uncommonCap:.55,rareShare:.25};
let writes=[];
const html=`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><script src="/js/forge.js"></script>
<script type=module>
import {mountRewardGuide} from "/js/reward_guide_v1.js";
const q=new URLSearchParams(location.search);
if(q.has('guide')){
 const base=${JSON.stringify(catalog)};
 const pool=base.offers.find(x=>x.id===${JSON.stringify(pool.id)});
 base.sources.push({id:'progress:forge',name:'Forge',status:'conditional',authority:'existing_server_path',evidence:pool.evidence,note:''});
 base.offers.push({...pool,id:'progress:forge:qa-pool',sourceId:'progress:forge',method:'pool_member',repeat:'source_policy',chance:null,details:{slot:'weapon',shardCost:{base:5,perRefine:2}}});
 mountRewardGuide(document.querySelector('main'),{apiPost:async path=>path==='/webapp/reward-catalog/state'?{ok:true,availability:{lastHowlMode:true,lastHowlRewards:true},catalog:base}:{ok:false},onNavigate:()=>{}});
}else{
 Forge.init({apiPost:(url,body)=>fetch(url+'?mode='+q.get('mode'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json())});
 Forge.open({buildingId:'qa-forge'});
}
</script><main></main>`;
const server=createServer(async(req,res)=>{
 const u=new URL(req.url,"http://127.0.0.1");
 if(u.pathname==="/")return res.writeHead(200,{"Content-Type":"text/html"}).end(html);
 if(/^\/js\/[a-z0-9_]+\.js$/.test(u.pathname))return res.writeHead(200,{"Content-Type":"text/javascript; charset=utf-8"}).end(await readFile("."+u.pathname));
 let buf="";for await(const s of req)buf+=s;
 const empty=u.searchParams.get("mode")==="unknown";
 const state={equipped:[],balances:{},shardSlots:["weapon","fangs"],...(empty?{}:{shards:{weapon_shards:3,fangs_shards:10},craftCfg:cfg,pityMap:{weapon:1,fangs:2}})};
 res.setHeader("Content-Type","application/json");
 if(u.pathname==="/webapp/forge/state")return res.end(JSON.stringify({ok:true,data:state}));
 if(u.pathname==="/webapp/forge/craft"){
   const body=JSON.parse(buf);writes.push(body);
   return res.end(JSON.stringify({ok:true,spent:5,made:[{key:"rustfang_fangs",name:"Rustfang Fangs",rarity:"uncommon"}],data:{...state,shards:{weapon_shards:3,fangs_shards:5}}}));
 }
 return res.end(JSON.stringify({ok:false}));
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const url="http://127.0.0.1:"+server.address().port+"/";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 p.setDefaultTimeout(8000);await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await p.goto(url+"?mode=active");
 await p.getByRole("button",{name:"Craft",exact:true}).tap();
 const progress=p.locator("[data-shard-craft-progress]");
 await p.getByText("Need 2 more Weapon shards",{exact:false}).waitFor();
 assert.equal(writes.length,0);
 assert.equal(await p.getByRole("button",{name:"Need Shards",exact:true}).isDisabled(),true);
 await p.locator(".ah-chip").filter({hasText:"Fangs"}).tap();
 await p.getByText("Have 10 · Per pull 5 · After 5",{exact:true}).waitFor().catch(async e=>{console.error(await progress.innerText(),await p.locator("select").evaluate(s=>s.value));throw e;});
 await p.getByRole("button",{name:"Forge Pull",exact:true}).tap();
 await p.getByText("Rustfang Fangs",{exact:true}).waitFor();
 assert.equal(writes.length,1);assert.equal(writes[0].slot,"fangs");assert.equal(writes[0].count,1);
 await p.goto(url+"?mode=unknown");
 await p.getByRole("button",{name:"Craft",exact:true}).tap();
 await p.getByText("Balance unconfirmed",{exact:true}).waitFor();
 assert.equal(await progress.innerText(),"Balance unconfirmed");
 await p.getByText("Odds unconfirmed",{exact:true}).waitFor();
 assert.equal(writes.length,1);
 await p.goto(url+"?guide");
 const name=catalog.rewards.find(row=>row.id===reward).name;
 const search=p.getByRole("searchbox");
 if(await search.count())await search.fill(name);
 await p.getByText(name,{exact:true}).first().tap();
 await p.getByText("Shard Craft: 5 weapon shards per pull",{exact:false}).waitFor();
 await p.getByText("the chance for this exact item is not published",{exact:false}).waitFor();
 console.log("PASS Forge shard deficit, confirmed craft response, missing-data fallback, catalogue rule and no inferred item odds");
}finally{await browser.close();await new Promise(ok=>server.close(ok));}
