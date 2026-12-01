import assert from "node:assert/strict";
import {createServer} from "vite";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
globalThis.window={location:{search:""},localStorage:{getItem:()=>null,setItem:()=>{}},S:{}};
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
try{
 const {parseCampaignResult}=await server.ssrLoadModule("/tactical-ops-src/host/foundationProgression.ts");
 const {matchingAfterActionReceipt}=await server.ssrLoadModule("/tactical-ops-src/ui/s3AfterAction.ts");
 const {OraclePrestigeReveal}=await server.ssrLoadModule("/tactical-ops-src/ui/TacticalLootHonors.tsx");
 const {setHost}=await server.ssrLoadModule("/tactical-ops-src/host/bridge.ts");
 const missionId="dead-relay-guardian",runId="campaign_verified_v1_dead_relay_guardian_"+"a".repeat(32);
 const receiptId="tops_settle_"+"b".repeat(64);
 const award={version:1,status:"AWARDED",rewardId:"frame:oracle_signal",missionId,runId,receiptId,grantId:receiptId+":oracle_signal",awardedAt:1800300000};
 const receipt={version:1,status:"CONFIRMED",runId,missionId,receiptId};
 const result={runId,missionId,victory:true,objectiveComplete:true,turns:4,squadStanding:3,squadDeployed:3,intelEarned:false,firstClear:true,atlasPointsGranted:1,settlementReceipt:receipt,prestigeReward:award};
 assert.deepEqual(parseCampaignResult(result).prestigeReward,award);
 assert.deepEqual(parseCampaignResult({...result,firstClear:false,atlasPointsGranted:0}).prestigeReward,award);
 assert.equal(parseCampaignResult({...result,prestigeReward:undefined}).prestigeReward,undefined);
 for(const [key,v] of Object.entries({version:2,status:"PENDING",rewardId:"frame:other",missionId:"dead-relay-courier",runId:"wrong",receiptId:"wrong",grantId:"wrong",awardedAt:-1})){
   const parsed=parseCampaignResult({...result,prestigeReward:{...award,[key]:v}});
   assert(parsed,key);assert.equal(parsed.prestigeReward,undefined,key);
 }
 const defeat=parseCampaignResult({...result,victory:false,objectiveComplete:false,firstClear:false,atlasPointsGranted:0});
 assert(defeat);assert.equal(defeat.prestigeReward,undefined);
 assert.equal(parseCampaignResult({...result,objectiveComplete:false}).prestigeReward,undefined);
 assert.equal(parseCampaignResult({...result,settlementReceipt:{...receipt,receiptId:"forged"}}).prestigeReward,undefined);
 assert.equal(parseCampaignResult({...result,settlementReceipt:undefined}),null);
 const stale=matchingAfterActionReceipt(parseCampaignResult(result),"another-run",missionId);
 assert(!stale);
 assert.deepEqual(matchingAfterActionReceipt(parseCampaignResult(result),runId,missionId).prestigeReward,award);
 setHost({openFrames:()=>{}});
 const html=renderToStaticMarkup(React.createElement(OraclePrestigeReveal,{award}));
 for(const expected of ["Server-confirmed campaign prestige","Oracle Signal","data-rarity=\"legendary\"","oracle_signal.webp","OPEN PROFILE FRAMES","COSMETIC ONLY","Awarded once per account"])assert(html.includes(expected),expected);
 assert(!html.includes("CLAIM REWARD")&&!html.includes("EQUIP NOW"));
 console.log("PASS exact Oracle Signal receipt, rejection of malformed/stale results, old backend compatibility, legendary card and profile navigation");
}finally{await server.close();}
