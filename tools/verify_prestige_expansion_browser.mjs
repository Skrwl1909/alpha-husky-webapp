import {chromium} from "playwright";
import assert from "node:assert/strict";
import {fileURLToPath} from "node:url";
const file=p=>fileURLToPath(new URL("../"+p,import.meta.url));
const browser=await chromium.launch({headless:true});
try{
 for(const width of [320,390,768]){
  const page=await browser.newPage({viewport:{width,height:800}});
  await page.route("https://res.cloudinary.com/**",r=>r.abort());
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><main style="max-width:500px;margin:auto" id="result"></main>');
  await page.addStyleTag({path:file("css/prestige_expansion_v1.css")});
  await page.addScriptTag({path:file("js/prestige_expansion_v1.js")});
  await page.evaluate(()=>{
   const p=window.PrestigeExpansionV1,root=document.querySelector("#result");
   const receiptId="prestige_settle_"+"a".repeat(64);
   const e=(key,source,op,extra)=>({version:1,status:"AWARDED",rewardId:"skin:"+key,sourceId:source,operationId:op,receiptId,grantId:receiptId+":"+key,awardedAt:1800300000,...extra});
   const m={result:"VICTORY",floorAttempted:30,floorCleared:30,rewards:{prestigeReward:e("vault_warden_alpha","challenge:fortress","moonlab_"+"b".repeat(32),{floor:30})}};
   const f={ok:true,result:{ok:true,key:"rustfang_fangs",slot:"fangs",newLevel:3,prestigeReward:e("shardborn_wardener","progress:forge","op",{slot:"fangs",itemKey:"rustfang_fangs",newLevel:3})}};
   window.clicked=0;
   p.append(root,p.moonlab(m),()=>window.clicked++);
   p.append(root,p.forge(f,"op","fangs","rustfang_fangs"),()=>window.clicked++);
   p.append(root,p.moonlab({...m,result:"DEFEAT"}));
  });
  assert.equal(await page.locator(".ah-prestige-unlock").count(),2);
  assert.equal(await page.getByRole("heading",{name:"Vault Warden Alpha"}).isVisible(),true);
  assert.equal(await page.getByRole("heading",{name:"Shardborn Wardener"}).isVisible(),true);
  await page.waitForFunction(()=>[...document.querySelectorAll(".ah-prestige-art img")].every(i=>i.hidden));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const buttons=page.getByRole("button",{name:"VIEW PROFILE SKINS"});
  assert.ok((await buttons.first().boundingBox()).height>=44);
  await buttons.first().click();assert.equal(await page.evaluate(()=>window.clicked),1);
  await page.close();
 }
 console.log("PASS responsive reward cards, error fallback, accessible CTA and defeat rejection");
}finally{await browser.close();}
