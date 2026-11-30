import assert from "node:assert/strict";
import { createServer } from "vite";
import { readFileSync } from "node:fs";
const server = await createServer({ configFile:false, server:{middlewareMode:true,hmr:false}, appType:"custom" });
try {
  const { confirmedConsequence, confirmedReturnAction, matchingAfterActionReceipt } = await server.ssrLoadModule("/tactical-ops-src/ui/s3AfterAction.ts");
  const state = { campaignIntel:{"dead-relay":{courierTraceAcquired:true}}, operations:{"dead-relay":{missions:{"dead-relay-hold":"available"}}}, fieldOps:{board:{cycleId:7,activeMissionIds:["field-relay-hold"]},records:{"field-relay-hold":{lastClearCycle:7,lastChallengeCycle:7}}} };
  const receipt = {runId:"run-1",missionId:"field-relay-hold",victory:true,regionalApplied:true,pressureBefore:3,pressureAfter:1,rankBefore:1,rankAfter:1};
  assert.equal(matchingAfterActionReceipt(receipt, "old-run", receipt.missionId),null,"stale run must not claim a result");
  assert.equal(matchingAfterActionReceipt(receipt, receipt.runId, "dead-relay-hold"),null,"wrong mission must not claim a result");
  assert.equal(matchingAfterActionReceipt(receipt, receipt.runId, receipt.missionId),receipt,"matching receipt remains available");
  const store = readFileSync("tactical-ops-src/store/battleStore.ts","utf8");
  const authority = readFileSync("tactical-ops-src/host/operationAuthority.ts","utf8");
  assert(store.includes("confirmedFieldReceipt(current.progression,runId,missionId)") &&
    store.includes("const result=confirmedFieldReceipt(canonical,runId,missionId)") &&
    authority.includes("result?.missionId!==missionId"),
    "Both pre-commit and canonical post-commit Field receipts must match run and mission");
  assert(store.includes("canonical=await loadFoundationProgression()") &&
    store.includes("if(canonical&&confirm(canonical))return") &&
    authority.includes("field?.lastCompletedMissionRunId!==runId"),
    "Lost-response recovery must refresh authenticated state and match canonical run and mission");
  assert(store.includes("op?.lastCompletedMissionRunId!==runId||result?.runId!==runId||result.missionId!==missionId||") && store.includes('result.settlementReceipt?.status!=="CONFIRMED"'),"Campaign receipt must match canonical run, mission and confirmed status before commit");
  assert(store.includes("if(confirm(current.progression))return") && store.includes("if(canonical&&confirm(canonical))return"),"Campaign retry must use the same run/mission confirmation path");
  assert(store.includes("confirmedFieldReceipt(s.progression,s.currentRunKey,s.selectedMissionId)") &&
    store.includes("s.campaignResult.missionId!==s.selectedMissionId"),
    "Navigation must not accept an unconfirmed or wrong-mission receipt");
  assert.equal(confirmedConsequence(null,null,state),null,"no receipt means no world claim");
  assert.equal(confirmedConsequence({...receipt,regionalApplied:false},null,state),null,"unapplied pressure is not a world change");
  assert.match(confirmedConsequence(receipt,null,state).detail,/3 → 1/);
  assert.equal(confirmedConsequence(null,{missionId:"dead-relay-courier",victory:true,intelEarned:false},state),null);
  assert.match(confirmedConsequence(null,{missionId:"dead-relay-courier",victory:true,intelEarned:true},state).label,/COURIER TRACE/);
  const earnedTrace = {runId:"courier-first",missionId:"dead-relay-courier",victory:true,intelEarned:true};
  assert.match(confirmedConsequence(null,earnedTrace,state).detail,/delayed by one round/);
  const g2State = {...state, vnextStartAvailable:true, deadRelayHoldRevisionAvailable:2};
  assert.match(confirmedConsequence(null,earnedTrace,g2State).detail,/round 3\. South-east entry/);
  const replayReceipt = matchingAfterActionReceipt(earnedTrace,"courier-replay",earnedTrace.missionId);
  assert.equal(confirmedConsequence(null,replayReceipt,g2State),null,"a Courier replay cannot claim the first run's Trace");
  assert.equal(confirmedConsequence(null,{...earnedTrace,victory:false},g2State),null,"a defeat cannot claim Trace");
  assert.equal(confirmedReturnAction(null,null,state),null);
  assert.match(confirmedReturnAction({...receipt,regionalApplied:false},null,state).reason,/Replay to practice|Front secured/);
  assert.equal(confirmedReturnAction({...receipt,victory:false},null,state).title,"TRY A DIFFERENT TACTIC");
  assert.equal(confirmedReturnAction(null,{missionId:"dead-relay-courier",victory:true},state).missionId,"dead-relay-hold");
  console.log("PASS: S3 after-action receipt boundaries and return recommendations");
} finally { await server.close(); }
