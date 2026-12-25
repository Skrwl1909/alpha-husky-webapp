import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync('index.html','utf8'),source=html.slice(html.indexOf('const READ_ONLY_STATE_DEDUPE_PATHS'),html.indexOf('window.S = window.S || {};',html.indexOf('const READ_ONLY_STATE_DEDUPE_PATHS')));
let actor='A';const wire=[],observed=[];
const sandbox={window:{StoryDelivery:{observeNextMove:(path,data)=>observed.push([path,data])}},console,
 capturePlayerScope:()=>[null,actor],samePlayerScope:(a,b=[null,actor])=>a[1]===b[1],perfNow:()=>0,
 apiPostRaw:(path,body)=>new Promise((resolve,reject)=>wire.push({path,body,resolve,reject}))};
vm.createContext(sandbox);vm.runInContext(source+'\nthis.post=apiPost',sandbox);
const post=sandbox.post,foundation='/webapp/tactical-foundation/state',front='/webapp/tactical-foundation/shattered-front',missions='/webapp/missions/state';
const a=post(foundation,{}),b=post(foundation,{});assert.equal(wire.length,1);
wire[0].resolve({ok:true,data:{revision:2}});assert.deepEqual(await a,await b);assert.equal(observed.length,1);
const x=post(front,{}),x2=post(front,{}),receipt=post(front,{runId:'operation-receipt-A'}),receipt2=post(front,{runId:'operation-receipt-B'});
assert.equal(wire.length,4);assert.deepEqual(wire[2].body,{runId:'operation-receipt-A'});assert.deepEqual(wire[3].body,{runId:'operation-receipt-B'});
wire[1].resolve({available:true});wire[2].resolve({operationImpact:'A'});wire[3].resolve({operationImpact:'B'});await Promise.all([x,x2,receipt,receipt2]);
const before=post(missions,{});const caught=before.catch(e=>e);
const write=post('/webapp/missions/action',{action:'resolve'});wire[5].resolve({ok:true,state:{active:null}});await write;
const after=post(missions,{});assert.equal(wire.length,7);
wire[6].resolve({ok:true,data:{active:null}});await after;wire[4].resolve({ok:true,data:{active:{id:'old'}}});assert.equal((await caught).code,'superseded');
assert.equal(observed.filter(([p,v])=>p===missions&&v?.data?.active?.id==='old').length,0);
const beforeField=post(front,{});const oldField=beforeField.catch(e=>e);const settle=post('/webapp/tactical-foundation/mission/continue',{runId:'fixture'});wire[8].resolve({ok:true});await settle;
const newField=post(front,{});wire[9].resolve({available:true});await newField;wire[7].resolve({available:true});assert.equal((await oldField).code,'superseded');
const oldAccount=post(foundation,{});const rejectOld=oldAccount.catch(e=>e);actor='B';const newAccount=post(foundation,{});wire[11].resolve({ok:true,data:{revision:1}});await newAccount;wire[10].resolve({ok:true,data:{revision:99}});assert.match((await rejectOld).message,/Account changed/);assert.equal(observed.filter(([p,v])=>p===foundation&&v?.data?.revision===99).length,0);
console.log('PASS exact transport: empty read coalescing; run-specific evidence independent; post-action stale mission/front rejected; cross-account guard');
const wallet='/webapp/supporter/state',oldWallet=post(wallet,{}),oldWalletFailed=oldWallet.catch(e=>e);
const unlink=post('/webapp/supporter/unlink',{run_id:'fixture'});wire[13].resolve({ok:true,support:{token:{linked:false}}});await unlink;
const newWallet=post(wallet,{});wire[14].resolve({ok:true,support:{token:{linked:false}}});await newWallet;
wire[12].resolve({ok:true,support:{token:{linked:true}}});assert.equal((await oldWalletFailed).code,'superseded');
console.log('PASS wallet confirmed mutation prevents old state response from relinking wallet');
