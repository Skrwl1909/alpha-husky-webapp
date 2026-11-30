import assert from "node:assert/strict";
import {createServer} from "vite";
globalThis.window={location:{search:""},localStorage:{getItem:()=>null,setItem:()=>{}},S:{}};
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
try{
 const host=await server.ssrLoadModule("/tactical-ops-src/host/foundationProgression.ts");
 const api=await server.ssrLoadModule("/tactical-ops-src/host/operationAuthority.ts");
 const {stepCampaign}=await server.ssrLoadModule("/tactical-ops-src/combat/campaignAuthority.ts");
 const stats={strength:0,agility:0,defense:0,vitality:0,intelligence:0,luck:0};
 for(const [missionId,objectiveType] of Object.entries(api.CAMPAIGN_ONLINE_OBJECTIVE)){
  const runId="campaign_verified_v1_"+missionId.replaceAll("-","_")+"_".padEnd(33,"1");
  const run={runId,missionId,squadIds:missionId==="broken-signal-recover"?["alpha","ally-02"]:["alpha","ally-02","ally-03"],
    packMastery:{},campaignContext:{version:1,courierTraceAcquired:false},
    rulesContract:{source:"BACKEND_SNAPSHOT",rulesetVersion:"tactical-intent-vnext.0",missionId,missionRevision:1,combatProfileVersion:3,masterySnapshotVersion:1,rewardPolicyVersion:1},
    combatProfileV2:{version:2,mode:"inputs-only",alpha:{level:1,base:stats,gear:stats},pet:null},
    combatProfileV3:{version:3,mode:"battle-v1",alpha:{hp:120,atk:28,def:12,spd:14},pet:null},
    authority:{version:1,runId,missionId,transport:"recover",objectiveType,rewardMode:"base"}};
  const op=missionId.startsWith("dead-relay")?"dead-relay":"broken-signal";
  const state={version:1,foundationStage:"completed",completed:true,revision:1,operations:{[op]:{status:"active",missions:{[missionId]:"available"},activeMissionRun:run}},operationAuthority:{version:1,missionIds:[missionId]},vnextStartAvailable:true};
  assert(api.authoritySupported(state,missionId));
  assert(!api.authoritySupported({...state,operationAuthority:{version:1,missionIds:[]}},missionId));
  assert.deepEqual(api.parseAuthority(run.authority,runId,missionId),run.authority);
  assert(host.isRecoverAuthorityRun(runId));
  let worker=stepCampaign(run),rev=0;
  let requests=[];
  const view=()=>({runId,revision:rev,token:"token-"+rev,battle:worker.battle,threats:worker.cycle.pending.map(x=>x.plan)});
  window.apiPost=async(path,body)=>{
   requests.push({path,body});
   if(path.endsWith("/mission/start")){
    assert.equal(body.recoverAuthorityVersion,1);
    return {ok:true,data:state,run:{...run,started:true}};
   }
   if(path.endsWith("/recover/state"))return {ok:true,recover:view()};
   if(path.endsWith("/recover/command")){
    assert.deepEqual(body,{runId,expectedRevision:rev,token:"token-"+rev,command:{type:"skip"}});
    worker=stepCampaign(run,worker,body.command);rev++;
    return {ok:true,recover:{...view(),frames:worker.frames}};
   }
   if(path.endsWith("/mission/continue")){
    assert.deepEqual(Object.keys(body).sort(),["expectedRevision","requestId","rulesetVersion","runId"]);
    // Transport-only fixture; real terminal proof is in Python strict-worker tests.
    const receipt={version:1,status:"CONFIRMED",runId,missionId,receiptId:"fixture"};
    const campaignResult={runId,missionId,victory:true,turns:4,objectiveComplete:true,squadStanding:run.squadIds.length,squadDeployed:run.squadIds.length,intelEarned:false,firstClear:true,atlasPointsGranted:1,settlementReceipt:receipt};
    state.operations[op]={status:"active",missions:{[missionId]:"cleared"},activeMissionRun:null,lastCompletedMissionRunId:runId,lastResult:campaignResult};
    return {ok:true,data:state,firstClear:true,campaignResult};
   }
   throw Error("unexpected "+path);
  };
  const started=await host.startOperationMission("start",0,missionId,run.squadIds,undefined,run.rulesContract.rulesetVersion);
  assert.equal(started.run.authority.objectiveType,objectiveType);
  const online=await host.loadRecoverBattle(runId,missionId);
  assert.equal(online.battle.objective?.type??"ELIMINATE",objectiveType);
  const next=await host.sendRecoverCommand(online,{type:"skip"});
  assert.equal(next.revision,1);
  const result=await host.continueOperationMission("settle",1,runId,false,undefined,undefined,run.rulesContract.rulesetVersion,false,true);
  assert.equal(result.campaignResult.atlasPointsGranted,1);
  assert.equal(result.state.operations[op].lastResult.settlementReceipt.status,"CONFIRMED");
  assert.equal(requests.length,4);
 }
 console.log("PASS five campaign authority transports and confirmed receipt parsing");
}finally{await server.close();}
