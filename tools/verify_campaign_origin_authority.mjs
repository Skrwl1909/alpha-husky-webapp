import assert from "node:assert/strict";
import {createServer} from "vite";
const runner=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
try {
 const {originReadyBrief,originMediaEligible,originResultBeat,originTraceBeat}=await runner.ssrLoadModule("/tactical-ops-src/data/campaignOriginAuthority.ts");
 const ids=["broken-signal-breach","broken-signal-recover","broken-signal-commander","dead-relay-courier","dead-relay-hold","dead-relay-guardian"];
 const [breach,recover,cmd,courier,hold,guardian]=ids;
 const p=(a,b)=>({completed:true,operationAuthority:{version:1,missionIds:ids},operations:{
   "broken-signal":{status:a[2]==="cleared"?"cleared":"active",missions:Object.fromEntries(ids.slice(0,3).map((x,i)=>[x,a[i]])),activeMissionRun:null,lastCompletedMissionRunId:null},
   "dead-relay":{status:b[2]==="cleared"?"cleared":"active",missions:Object.fromEntries(ids.slice(3).map((x,i)=>[x,b[i]])),activeMissionRun:null,lastCompletedMissionRunId:null},
 }});
 const opened=p(["available","locked","locked"],["locked","locked","locked"]);
 assert.equal(originMediaEligible(null,"O1-00","first"),false);
 assert.equal(originMediaEligible({...opened,completed:false},"O1-00","first"),false);
 assert.equal(originMediaEligible(opened,"O1-00","first"),true);
 for(const scene of ["O1-00","O1-06","O2-00","O2-06"])assert.equal(originMediaEligible(opened,scene,"archive"),false);
 assert.equal(originMediaEligible(opened,"O2-00","first"),false);
 assert.equal(originReadyBrief(opened,breach,false).brief,"O1-01");
 assert.equal(originReadyBrief(opened,recover,false),undefined);
 assert.equal(originReadyBrief(opened,breach,true),undefined);
 opened.operations["broken-signal"].activeMissionRun={runId:"confirmed",missionId:breach};
 assert.equal(originMediaEligible(opened,"O1-00","first"),false);
 const all=["cleared","cleared","cleared"];
 const afterOp1=p(all,["available","locked","locked"]);
 assert.equal(originMediaEligible(afterOp1,"O1-06","archive"),true);
 assert.equal(originMediaEligible(afterOp1,"O2-00","first"),true);
 assert.equal(originMediaEligible(afterOp1,"O2-00","archive"),false);
 const inconsistent=p(["available","locked","locked"],["available","locked","locked"]);
 assert.equal(originMediaEligible(inconsistent,"O2-00","first"),false);
 const afterOp2=p(all,all);
 for(const scene of ["O1-00","O1-06","O2-00","O2-06"])assert.equal(originMediaEligible(afterOp2,scene,"archive"),true);
 const runId="server-run";
 const receipt=(missionId,victory=true,firstClear=true)=>({missionId,runId,victory,firstClear,objectiveComplete:victory,
   settlementReceipt:{version:1,status:"CONFIRMED",runId,missionId,receiptId:"durable"}});
 for(const [i,mission] of ids.entries()){
   const op=i<3?"broken-signal":"dead-relay";
   const state=p(i<3?ids.slice(0,3).map((_,j)=>j<i?"cleared":j===i?"available":"locked"):all,
                 ids.slice(3).map((_,j)=>j+3<i?"cleared":j+3===i?"available":"locked"));
   state.operations[op].lastCompletedMissionRunId=runId;
   assert.equal(originResultBeat(state,runId,mission,receipt(mission,false,false),null,false,false),"O"+(i<3?1:2)+"-F0"+(i%3+1));
   assert.equal(originResultBeat(state,runId,mission,receipt(mission,false,false),null,false,true),undefined);
   assert.equal(originResultBeat(state,runId,mission,receipt(mission,false,false),null,true,false),undefined);
   assert.equal(originResultBeat(state,"wrong-run",mission,receipt(mission,false,false),null,false,false),undefined);
   assert.equal(originResultBeat(state,runId,mission,{...receipt(mission,false,false),settlementReceipt:null},null,false,false),undefined);
   state.operations[op].activeMissionRun={runId,missionId:mission};
   assert.equal(originResultBeat(state,runId,mission,receipt(mission,false,false),null,false,false),undefined);
 }
 for(const [i,mission] of ids.entries()){
   const op=i<3?"broken-signal":"dead-relay";
   const state=p(all,all);
   state.operations[op].lastCompletedMissionRunId=runId;
   assert.equal(originResultBeat(state,runId,mission,receipt(mission,false,false),null,false,false),undefined);
   assert.equal(originResultBeat(state,runId,mission,receipt(mission,true,false),null,false,false),undefined);
   if(mission!==courier)assert.equal(originResultBeat(state,runId,mission,receipt(mission),null,false,false),
     ["O1-02","O1-04","O1-06",null,"O2-04","O2-06"][i]);
 }
 afterOp1.operations["broken-signal"].lastCompletedMissionRunId=runId;
 assert.equal(originResultBeat(afterOp1,runId,cmd,null,{runId,missionId:cmd,firstClear:true},false,false),"O1-06");
 const state=p(all,["cleared","available","locked"]);
 state.operations["dead-relay"].lastCompletedMissionRunId=runId;
 assert.equal(originResultBeat(state,runId,courier,receipt(courier),null,false,false),undefined);
 for(const flag of [true,false]){
   state.campaignIntel={"dead-relay":{courierTraceAcquired:flag}};
   // Intel flag, not score, replay, elapsed rounds, or receipt.intelEarned.
   assert.equal(originResultBeat(state,runId,courier,{...receipt(courier),intelEarned:!flag},null,false,false),flag?"O2-02A":"O2-02B");
   assert.equal(originTraceBeat(state,hold,{runId,missionId:hold,campaignContext:{courierTraceAcquired:true}},3),flag?"O2-03T":undefined);
   assert.equal(originTraceBeat(state,hold,{runId,missionId:hold,campaignContext:{courierTraceAcquired:flag}},2),undefined);
   assert.equal(originTraceBeat(state,hold,{runId,missionId:hold,campaignContext:{courierTraceAcquired:false},chapterIntel:{effectiveRound:3}},3),undefined);
 }
 console.log("PASS Origin: six mission briefs/results, pending/incorrect/abandoned outcomes suppressed, first clears and replay constraints, both persisted trace branches, HOLD acceptance and all archive gates");
} finally {await runner.close();}
