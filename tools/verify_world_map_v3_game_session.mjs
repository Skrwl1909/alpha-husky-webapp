import assert from 'node:assert/strict';
import {createGameSession} from '../world-map-v3/24v-rc1/js/game-session.js';
import {REGION_NODES} from '../world-map-v3/24v-rc1/js/progression.js';
const tick=()=>new Promise(r=>setImmediate(r));let count=0;const test=async(name,f)=>{await f();count++;console.log('PASS',name)};
let requests=[],calls=[],listeners=new Set(),events=new Map(),account='A',fallback=0,view=null,relay={valid:true,canOpenRelay7:false,relay7Available:true};
const ids=Object.values(REGION_NODES).flat();const catalog=ids.filter(x=>x!=='world_exploration').map(id=>({id,action:'building_enter'}));const sub=fn=>{listeners.add(fn);return()=>listeners.delete(fn)};
const host={MapRuntimeData:{getCatalog:()=>({nodes:catalog}),subscribe:sub},AHMap:{getNodeRuntimeState:()=>null,subscribe:sub},CTA:{subscribe:sub},WorldExploration:{getSnapshot:()=>relay,subscribe:sub},MapObjectiveResolver:{getCurrent:()=>null},addEventListener:(e,f)=>events.set(e,f),removeEventListener:(e)=>events.delete(e)};
let nodeReturn=true,hold=null;
const session=createGameSession({host,readFoundation:()=>new Promise((resolve,reject)=>requests.push({resolve,reject})),readAccount:()=>account,openNode:async id=>{calls.push(['node',id]);return hold?await hold:nodeReturn},openSurface:id=>{calls.push(['surface',id]);return true},onFallback:()=>fallback++});
session.subscribe(v=>view=v);
const state=(name='Rustfang')=>({version:1,revision:3,foundationStage:'completed',equippedPet:{id:'private-id',name},packMastery:{'pet:private-id':{stage:2,progress:3}},operations:{'broken-signal':{status:'cleared',missions:{'broken-signal-breach':'cleared'}}}});
await test('unknown foundation and locked Relay remain independent',()=>{assert.equal(view.companion,null);assert.equal(view.locations.dead_relay_exchange.access,'locked')});
await test('all 15 nodes and one separate surface use native callbacks',async()=>{for(const [region,nodes] of Object.entries(REGION_NODES))for(const id of nodes)assert.equal(await session.enter(region,id),true);assert.equal(calls.length,16);assert.equal(calls.filter(x=>x[0]==='surface').length,1)});
await test('foreign region, unknown destination and Locked Horizons rejected',async()=>{assert.equal(await session.enter('locked_horizons','alpha_den'),false);assert.equal(await session.enter('citadel','world_exploration'),false);assert.equal(await session.enter('citadel','__proto__'),false);assert.equal(calls.length,16)});
await test('parallel attempts rejected; native false preserved',async()=>{let release;hold=new Promise(r=>release=r);const p=session.enter('citadel','alpha_den');assert.equal(await session.enter('citadel','vault_forge'),false);release(false);assert.equal(await p,false);hold=null});
await test('late response cannot overwrite newer account snapshot',async()=>{const second=session.refresh();requests[1].resolve(state('New pet'));await second;requests[0].resolve(state('Old pet'));await tick();assert.equal(view.companion.name,'New pet');assert.equal(view.mastery.PET.stage,2);assert.ok(!JSON.stringify(view).includes('private-id'))});
await test('unknown incomplete Relay booleans never become false unlock',async()=>{relay={valid:true,canOpenRelay7:true};for(const f of listeners)f();await tick();assert.equal(view.locations.dead_relay_exchange.access,'unknown');relay={valid:true,canOpenRelay7:true,relay7Available:true};for(const f of listeners)f();await tick();assert.equal(view.locations.dead_relay_exchange.access,'ready')});
await test('refresh failure preserves last confirmed progression',async()=>{const p=session.refresh();const old=view.operations;assert.equal(view.companion.name,'New pet');requests[2].reject(Error('offline'));await p;assert.deepEqual(view.operations,old);assert.equal(view.companion.name,'New pet')});
await test('native Exploration suspends V3 subscriptions and discards in-flight results',async()=>{
 const p=session.refresh(), pending=requests.length;
 session.setSuspended(true);
 assert.equal(await session.enter('citadel','alpha_den'),false);
 events.get('ah:profile-updated')();
 for(const f of listeners)f();
 await session.refresh();
 assert.equal(requests.length,pending);
 requests.at(-1).resolve(state('Captured while hidden'));await p;await tick();
 assert.equal(view.companion.name,'New pet');
 session.setSuspended(false);
 assert.equal(requests.length,pending+1);
 requests.at(-1).resolve(state('Current pet'));await tick();
 assert.equal(view.companion.name,'Current pet');
});
await test('account change rejects entry and requests V2 fallback',async()=>{account='B';assert.equal(await session.enter('citadel','alpha_den'),false);assert.equal(fallback,1)});
await test('dispose removes subscriptions and all further dispatch',async()=>{session.dispose();assert.equal(listeners.size,0);assert.equal(events.size,0);assert.equal(await session.enter('citadel','alpha_den'),false)});
console.log(`${count} game-session contract groups passed (mocked callbacks; no live account or UI).`);
// Independent pet read is projected without exposing raw IDs, and never needs Foundation to resolve first.
let v=null;
const second=createGameSession({host,readFoundation:async()=>null,readPets:async()=>({pets:[{id:'private-pet',type:'rustfang',name:'Rustfang',level:3,is_active:true}]}),openNode:()=>true,openSurface:()=>true,onFallback:()=>{}});
second.subscribe(x=>v=x);await tick();assert.equal(v.companion.portrait,'rustfang');assert.equal(v.companion.level,3);assert.ok(!JSON.stringify(v).includes('private-pet'));second.dispose();console.log('PASS independent equipped pet read, known local portrait and no raw ID');
const {projectFrontier}=await import('../world-map-v3/24v-rc1/js/progression.js');
const intel=(id,leadersMap,extra={})=>projectFrontier({runtime:{[id]:{...extra,sources:{leadersMap}}}}).locations[id].factionIntel;
assert.equal(intel('edge_of_chain',{ownerFaction:'rogue_byte'}),'Site control: Rogue Byte');
assert.equal(intel('edge_of_chain',{owner:'echo_wardens'}),'Site control: Echo Wardens');
assert.equal(intel('edge_of_chain',{ownerFaction:'echo_wardens',owner:'rogue_byte'}),null);
assert.equal(intel('edge_of_chain',null,{ownerFaction:'rogue_byte',scores:{rogue_byte:900}}),null);
assert.equal(intel('alpha_den',{ownerFaction:'rogue_byte'}),null);
assert.equal(intel('edge_of_chain',{owner:'__proto__'}),null);
assert.equal(intel('phantom_nodes',{ownerFaction:'pack_burners',copyMode:'pack_vs_wasteland',wastelandPressure:0}),'Wasteland pressure (PvE): 0/100');
assert.equal(intel('phantom_nodes',{isFrontlinePressure:true,wastelandPressure:'unknown'}),'Wasteland threat (PvE)');
console.log('PASS verified owner, score-only/foreign/conflicting safeguards, and PvE pressure independent of ownership');

import {relayFieldProjection as project} from '../world-map-v3/24v-rc1/js/progression.js';
let relayFoundation = {foundationStage:"completed",fieldOps:{board:{reportVersion:3,nextRotationAt:900,activeMissionIds:["field-relay-recovery"]}}};
assert.equal(project(relayFoundation,800).lastRecovery,null); // One participant can start without PvP.
assert.equal(project(relayFoundation,900),null); // No stale availability at the boundary.
const result={runId:"run",missionId:"field-relay-recovery",victory:true,regionalApplied:true,pressureBefore:2,pressureAfter:1,
 settlementReceipt:{status:"CONFIRMED",version:1,rewardMode:"earned",missionId:"field-relay-recovery",runId:"run",receiptId:"tops_settle_"+"1".repeat(64)}};
let relayView=x=>project({...relayFoundation,fieldOps:{...relayFoundation.fieldOps,lastResult:x}},800);
const finish=relayView(result);
assert.deepEqual(finish.lastRecovery,{label:"Your Field Ops pressure",before:2,after:1});
assert.equal(relayView({...result,settlementReceipt:null}).lastRecovery,null);
assert.equal(relayView({...result,regionalApplied:false}).lastRecovery,null); // outside-rotation Supply
assert.equal(relayView({...result,settlementReceipt:{...result.settlementReceipt,runId:"another"}}).lastRecovery,null);
assert.equal(relayView({...result,settlementReceipt:{...result.settlementReceipt,rewardMode:"practice"}}).lastRecovery,null);
assert.equal(relayView({...result,victory:false}).lastRecovery,null);
assert.deepEqual(relayView(result),finish); // same receipt never increments anything
assert(!JSON.stringify(finish).includes("tops_settle"));
assert.equal(project(null,800),null); // after switching account, nothing retained
console.log('PASS Relay Field projection: solo ready, expiry, saved result, pending/foreign/practice/out-of-cycle/defeat rejection, idempotent relayView, account privacy');

const foundationReads=[],frontReads=[],seen=[];
let uid='test-A';
const snapshotP=value=>({...state(),fieldOps:{board:{cycleId:5,nextRotationAt:2_000_000_000},region:{cycleId:5,pressure:value}}});
const snapshotFront=value=>({schema:'shattered-front.v1',available:true,nextResolutionAt:2_000_000_000,sectors:
 ['signal_recovery','defense_line','recon_outpost','supply_approach'].map((sector,i)=>({sector,missionId:["field-relay-recovery","field-relay-hold","field-relay-intercept","field-rearguard"][i],state:'active',owner:null,influence:{rogue_byte:value},fieldRotationAvailable:true,personalObjectiveComplete:true}))});
const tested=createGameSession({host,readAccount:()=>uid,
 readFoundation:()=>new Promise((ok,reject)=>foundationReads.push({ok,reject})),
 readShatteredFront:()=>new Promise((ok,reject)=>frontReads.push({ok,reject})),
 openNode:()=>true,openSurface:()=>true,onFallback:()=>{}});
tested.subscribe(x=>seen.push(x.shatteredFront));
foundationReads[0].ok(snapshotP(3)); frontReads[0].ok(snapshotFront(1)); await tick();
const stable=()=>seen.at(-1);
assert.equal(stable().personalPvePressure,3);
const slow=tested.refresh(),newer=tested.refresh();
assert.equal(stable().personalPvePressure,3);assert.equal(stable().list[0].influence[0][1],1);
frontReads[2].ok(snapshotFront(2)); await tick();
assert.equal(stable().personalPvePressure,3);assert.equal(stable().list[0].influence[0][1],2);
foundationReads[2].reject(Error('offline'));await newer;
foundationReads[1].ok(snapshotP(1));frontReads[1].ok(snapshotFront(1));await slow;
assert.equal(stable().personalPvePressure,3);assert.equal(stable().list[0].influence[0][1],2);
const failure=tested.refresh();foundationReads[3].reject(Error('offline'));frontReads[3].reject(Error('offline'));await failure;
assert.equal(stable().stale,true);assert.equal(stable().personalPvePressure,3);
const recovered=tested.refresh();foundationReads[4].ok(snapshotP(1));frontReads[4].ok(snapshotFront(2));await recovered;
assert.equal(stable().personalPvePressure,1);assert.equal(stable().stale,false);
const revoked=tested.refresh();foundationReads[5].reject(Error('http_401'));frontReads[5].ok({code:'unauthorized'});await revoked;
assert.equal(stable(),null);
const uponSwitch=tested.refresh();uid='test-B';
foundationReads[6].ok(snapshotP(1));frontReads[6].ok(snapshotFront(2));await uponSwitch;assert.equal(stable(),null);
tested.dispose();
console.log('PASS confirmed Shattered pressure and public state survive slow requests, overlap and transient failures; auth clears both');

const clicks=[];
let selection=true, freshRead=true, readPayload=snapshotFront(1), routeUid='QA-A';
const routed=createGameSession({host,readAccount:()=>routeUid,
 readFoundation:async()=>null,readShatteredFront:async()=>{
  if(!freshRead)throw Error("transient");
  return readPayload;
 },openFieldBrief:(mission,canOpen)=>{if(!canOpen())return false;clicks.push(mission);return true},
 openNode:()=>true,openSurface:()=>true,onFallback:()=>{}});
await tick();
assert(await routed.reviewFieldOp('signal_recovery',()=>selection));
assert(await routed.reviewFieldOp('defense_line',()=>selection));
readPayload.sectors[0].missionId="field-relay-hold";
assert.equal(await routed.reviewFieldOp('signal_recovery',()=>selection),false);
readPayload=snapshotFront(1);readPayload.sectors[0].fieldRotationAvailable=false;
assert.equal(await routed.reviewFieldOp('signal_recovery',()=>selection),false);
readPayload=snapshotFront(1);readPayload.syncPending=true;
assert.equal(await routed.reviewFieldOp('signal_recovery',()=>selection),false);
readPayload=snapshotFront(1);readPayload.nextResolutionAt=1;
assert.equal(await routed.reviewFieldOp('signal_recovery',()=>selection),false);
readPayload=snapshotFront(1);freshRead=false;
assert.equal(await routed.reviewFieldOp('signal_recovery',()=>selection),false);
freshRead=true;selection=false;
assert.equal(await routed.reviewFieldOp('signal_recovery',()=>selection),false);
selection=true;
const switching=routed.reviewFieldOp('signal_recovery',()=>selection);routeUid="QA-B";
assert.equal(await switching,false);
assert.deepEqual(clicks,['field-relay-recovery','field-relay-hold']);
routed.dispose();
console.log("PASS native brief binding: two valid sectors; mismatch, inactivity, pending, expiry, connection, navigation and account change fail closed");

const observed=[],pendingReads=[];
let accountRuntime='runtime-A',runtimeFallback=0;
const runtimeSession=createGameSession({host,readAccount:()=>accountRuntime,readFoundation:async()=>null,
 readShatteredFront:()=>new Promise((resolve,reject)=>pendingReads.push({resolve,reject})),
 openNode:()=>true,openSurface:()=>true,onFallback:()=>runtimeFallback++});
runtimeSession.subscribe(v=>observed.push(v.shatteredFront));
pendingReads[0].resolve(snapshotFront(1));await tick();
const lastRuntime=()=>observed.at(-1);
let oldRead=runtimeSession.refresh(),newRead=runtimeSession.refresh();
pendingReads[2].resolve(snapshotFront(2));await newRead;
pendingReads[1].resolve(snapshotFront(1));await oldRead;
assert.equal(lastRuntime().list[0].influence[0][1],2);
let pending=runtimeSession.refresh();const partial=snapshotFront(1);partial.syncPending=true;
pendingReads[3].resolve(partial);await pending;
assert.equal(lastRuntime().list[0].influence[0][1],2);assert.equal(lastRuntime().syncPending,true);
let transient=runtimeSession.refresh();pendingReads[4].reject(Error('network'));await transient;
assert.equal(lastRuntime().list[0].influence[0][1],2);assert(lastRuntime().stale);
let resolved=runtimeSession.refresh();const next=snapshotFront(1);next.nextResolutionAt+=172800;next.sectors[0].owner='rogue_byte';next.sectors[0].state='controlled';next.sectors[0].influence={};
pendingReads[5].resolve(next);await resolved;assert.equal(lastRuntime().list[0].owner,'rogue_byte');assert.equal(lastRuntime().resolution,next.nextResolutionAt);assert.equal(lastRuntime().stale,false);
let backward=runtimeSession.refresh();pendingReads[6].resolve(snapshotFront(2));await backward;assert.equal(lastRuntime().resolution,next.nextResolutionAt);
let unavailable=runtimeSession.refresh();pendingReads[7].resolve({schema:'shattered-front.v1',available:false});await unavailable;assert.equal(lastRuntime(),null);
let cross=runtimeSession.refresh();accountRuntime='runtime-B';pendingReads[8].resolve(next);await cross;assert.equal(runtimeFallback,1);assert.equal(lastRuntime(),null);
runtimeSession.dispose();console.log('PASS runtime: pending projection, network failure, out-of-order responses, older window, true rollover, confirmed absence and account switch');
