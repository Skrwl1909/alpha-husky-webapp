import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import test from "node:test";
import {destinationFor} from "../js/reward_guide_v1.js";
const read=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const window={};
vm.runInNewContext(read("js/prestige_expansion_v1.js"),{window});
const p=window.PrestigeExpansionV1;
const receiptId="prestige_settle_"+"a".repeat(64);
function event(key,source,op,extra){return {version:1,status:"AWARDED",rewardId:"skin:"+key,
 sourceId:source,operationId:op,receiptId,grantId:receiptId+":"+key,awardedAt:1800300000,...extra};}
const vault=()=>({result:"VICTORY",floorAttempted:20,floorCleared:20,rewards:{prestigeReward:event("vault_warden_alpha","challenge:fortress","moonlab_"+"b".repeat(32),{floor:20})}});
const forge=()=>({ok:true,result:{ok:true,key:"rustfang_fangs",slot:"fangs",newLevel:3,prestigeReward:event("shardborn_wardener","progress:forge","op",{slot:"fangs",itemKey:"rustfang_fangs",newLevel:3})}});
test("Moon Lab only renders a matching server award",()=>{
 assert.equal(p.moonlab(vault()).key,"vault_warden_alpha");
 assert.equal(p.moonlab({result:"VICTORY",floorAttempted:20}),null);
 for(const patch of [{result:"DEFEAT"},{floorAttempted:19},{floorCleared:21}])assert.equal(p.moonlab({...vault(),...patch}),null);
 for(const patch of [{status:"PENDING"},{receiptId:"fake"},{sourceId:"progress:forge"},{floor:19},{operationId:"fake"},{version:2}]) {
  const v=vault();Object.assign(v.rewards.prestigeReward,patch);assert.equal(p.moonlab(v),null);}
});
test("Forge must match actual successful item, slot, operation and level",()=>{
 const project=v=>p.forge(v,"op","fangs","rustfang_fangs");
 assert.equal(project(forge()).key,"shardborn_wardener");
 assert.equal(project({ok:true,result:{ok:true,newLevel:3}}),null);
 for(const patch of [{ok:false},{newLevel:2},{slot:"pet"},{key:"other"}]){const f=forge();Object.assign(f.result,patch);assert.equal(project(f),null);}
 for(const patch of [{operationId:"wrong"},{itemKey:"other"},{newLevel:2},{grantId:"fake"}]){const f=forge();Object.assign(f.result.prestigeReward,patch);assert.equal(project(f),null);}
});
test("Guide uses the existing Moon Lab and Forge destinations; blocked stays blocked",()=>{
 const m={availability:{lastHowlMode:true,lastHowlRewards:true}};
 assert.equal(destinationFor(m,{id:"challenge:fortress",status:"conditional"}),"moon-lab");
 assert.equal(destinationFor(m,{id:"progress:forge",status:"conditional"}),"forge");
 assert.equal(destinationFor(m,{id:"challenge:fortress",status:"blocked"}),null);
 const shell=read("js/reward_guide_shell.js");
 assert.match(shell,/case "moon-lab": return typeof global\.Fortress\?\.open/);
 assert.match(shell,/ensureFortressLoaded\(api\(\)/);
 assert.match(read("js/fortress.js"),/PrestigeExpansionV1\?\.moonlab\(t\)/);
 assert.match(read("js/forge.js"),/PrestigeExpansionV1\?\.forge\(response, operation, it.slot, it.key\)/);
 assert.match(read("index.html"),/prestige_expansion_v1\.js\?v=p3c2-1/);
});
