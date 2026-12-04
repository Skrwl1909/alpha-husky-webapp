import assert from "node:assert/strict";
import {createServer} from "vite";
import {REPLAY_PREFIX} from "../js/campaign_replay_model.js";
globalThis.window={location:{search:""},localStorage:{getItem:()=>null,setItem:()=>{}},S:{}};
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
try{
 const core=await vite.ssrLoadModule("/tactical-ops-src/host/foundationProgression.ts");
 const replay=await vite.ssrLoadModule("/tactical-ops-src/host/campaignReplay.ts");
 const squadIds=["alpha","ally-02","ally-03"];
 const state={version:1,foundationStage:"completed",completed:true,revision:14,operations:{}};
 for(const [missionId,runId] of [["silent-route-cold-approach","campaign_c1_cold_"+"a".repeat(32)],["silent-route-dead-air","campaign_c11_dead_"+"b".repeat(32)]]){
  const isDead=missionId.endsWith("dead-air");
  const binding={runId,missionId,operationId:"op03",mode:"REPLAY_REWARDED",targetSlot:"ring"};
  const receipt={id:"campaign_replay_settle_"+ "c".repeat(64),...binding,weekId:3082,awardedAt:1796308800,reward:{xp:10,bones:25,scrap:1,runeDust:0,shards:1}};
  const objective={phase:"inspect",carrierId:null,terminal:{c:6,r:2},key:null,extraction:null};
  let requests=[],revision=0,wrong=false,mode=binding.mode,caseOutcome="victory";
  function combat(){
   return {ok:true,data:state,campaignReplay:{...binding,mode,targetSlot:wrong?"offhand":"ring"},rewardPolicy:mode,
    terminal:false,...isDead?{objective}:{},combat:{runId,revision,token:"a".repeat(32),threats:[],
    battle:{round:1,units:[{id:"alpha",team:"ally",defeated:false}],activeId:"alpha",outcome:"ongoing",objective:null}}};
  }
  window.apiPost=async(path,body)=>{
    requests.push({path,body});
    if(path===REPLAY_PREFIX+"start"||path===REPLAY_PREFIX+"combat")return combat();
    if(path===REPLAY_PREFIX+"command"){revision++;return combat();}
    if(path===REPLAY_PREFIX+"settle")return {ok:true,data:{...state,revision:15},receipt:{runId,missionId,mode,outcome:caseOutcome},campaignReplayReceipt:receipt};
    throw Error("unexpected endpoint");
  };
  const picked={mode:"REPLAY_REWARDED",targetSlot:"ring"};
  const start=await replay.startOp03Replay(14,missionId,squadIds,picked);
  assert.deepEqual(start.run,binding);
  assert.equal(start.view.replayObjective?.phase,isDead?"inspect":undefined);
  assert.equal(requests[0].path,REPLAY_PREFIX+"start");
  assert.equal("planId" in requests[0].body,false);
  assert.deepEqual(requests[0].body.campaignReplay,picked);
  const command=isDead?{type:"inspect"}:{type:"skip"};
  const next=await replay.commandOp03Replay(start.run,start.view,command);
  assert.equal(next.revision,1);
  assert.deepEqual(requests[1],{path:REPLAY_PREFIX+"command",body:{runId,expectedCombatRevision:0,token:"a".repeat(32),command}});
  assert.equal((await replay.resumeOp03Replay(start.run)).runId,runId);
  wrong=true;await assert.rejects(replay.resumeOp03Replay(start.run),{code:"invalid_campaign_replay_response"});wrong=false;
  const end=await replay.finishOp03Replay(start.run,"settle",14);
  assert.equal(end.receipt.id,receipt.id);
  assert.equal(end.outcome,"victory");
  await replay.finishOp03Replay(start.run,"settle",14);
  assert.equal(requests.at(-1).body.requestId,requests.at(-2).body.requestId);
  caseOutcome="defeat";
  await assert.rejects(replay.finishOp03Replay(start.run,"settle",14),{code:"invalid_campaign_replay_response"});
 }
 let request;
 const missionId="broken-signal-breach";
 const run={runId:"campaign_verified_v1_broken_signal_breach_"+ "d".repeat(32),missionId,squadIds,started:true};
 const bind={runId:run.runId,missionId,operationId:"op01",mode:"TRAINING",targetSlot:"fangs"};
 window.apiPost=async(path,body)=>{request={path,body};return {ok:true,data:state,run,campaignReplay:body.campaignReplay?bind:undefined};};
 const old=await core.startOperationMission("old",14,missionId,squadIds);
 assert.equal(old.campaignReplay,undefined);
 assert.equal("campaignReplay" in request.body,false);
 const chosen=await core.startOperationMission("replay",14,missionId,squadIds,undefined,undefined,false,undefined,undefined,undefined,{mode:"TRAINING",targetSlot:"fangs"});
 assert.equal(request.path,"/webapp/tactical-foundation/mission/start");
 assert.deepEqual(request.body.campaignReplay,{mode:"TRAINING",targetSlot:"fangs"});
 assert.deepEqual(chosen.campaignReplay,bind);
 console.log("PASS replay client transport: same accepted bindings, legacy optional mode, OP03 commands, no plan injection and receipt matching");
} finally {await vite.close();}
