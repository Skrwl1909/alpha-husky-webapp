// Drive the compiled worker as the server does. All wins/losses use legal
// commands fed back through the real subprocess, not edited battle snapshots.
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";

const [binary, encounterPath] = process.argv.slice(2);
const base=JSON.parse(readFileSync(encounterPath,"utf8")).encounter;
const run=(planId,mode="CANONICAL")=>({...base,campaignExtensionContext:{...base.campaignExtensionContext,planId,mode}});
const direct=run("direct-approach");
const staged=run("staged-approach");
const md=(a,b)=>Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
function call(encounter,result,command){
  const snapshot=result&&Object.fromEntries(["battle","cycle","statusSequence","objective"].map(k=>[k,result[k]]));
  const output=spawnSync(process.execPath,[binary],{input:JSON.stringify({encounter,snapshot,command}),encoding:"utf8",maxBuffer:1<<22});
  if(output.status!==0)throw Error(output.stderr);
  return JSON.parse(output.stdout);
}

function routeCandidates(actor,field,target){
  const occupied=new Set(field.units.filter(u=>!u.defeated).map(u=>u.c+","+u.r));
  const visit=new Set([actor.c+","+actor.r]);
  const result=[];
  const queue=[{c:actor.c,r:actor.r,d:0}];
  for(const x of queue){
    if(x.d===actor.move)continue;
    for(const [dc,dr] of [[1,0],[0,1],[-1,0],[0,-1]]){
      const c=x.c+dc,r=x.r+dr,k=c+","+r;
      if(c<0||r<0||c>=10||r>=7||occupied.has(k)||visit.has(k))continue;
      visit.add(k);
      queue.push({c,r,d:x.d+1});
      if(md({c,r},target)<md(actor,target))result.push({type:"move",c,r});
    }
  }
  return result.sort((a,b)=>md(a,target)-md(b,target));
}

let testedWrongActor=false;
function play(encounter,wantedBearer,adversarial=""){
  let state=call(encounter),commands=[];
  const initial=state;
  let inspectTurn=null,pickupTurn=null,extractionTurn=null;
  const stages=encounter.campaignExtensionContext.planId;
  let reserveChecked=false, eliminatedBeforeExtract=false;
  for(let i=0;i<380 && state.battle.outcome==="ongoing";i++){
    const b=state.battle, o=state.objective;
    const a=b.units.find(u=>u.id===b.activeId);
    const enemies=b.units.filter(u=>u.team==="enemy"&&!u.defeated).sort((x,y)=>
      x.hp-y.hp||md(x,a)-md(y,a));
    let choices=[];
    const carrying=o.phase==="extract"&&o.carrierId===a.id;
    const inspection=o.phase==="inspect"&&md(a,o.terminal)<=1;
    const pickup=o.phase==="pickup"&&a.id===wantedBearer&&md(a,o.key)===0;
    const extraction=carrying&&md(a,o.extraction)===0;
    if(inspection)choices.push({type:"inspect"});
    if(pickup)choices.push({type:"pickup"});
    if(extraction&&adversarial!=="carrier-loss")choices.push({type:"extract"});
    if(o.phase==="extract"&&a.id!==wantedBearer&&!testedWrongActor){
      assert.equal(call(encounter,state,{type:"extract"}),null,"wrong hero cannot extract");
      testedWrongActor=true;
    }
    const steerGoal=o.phase==="inspect" ? o.terminal : o.phase==="pickup"&&a.id===wantedBearer ? o.key : carrying ? o.extraction : null;
    if(!(adversarial==="carrier-loss"&&o.phase==="extract")) {
      for(const skill of [...a.skillIds].reverse()){
        if(a.cooldowns?.[skill]||/mend|howl|pack|guard|heal/.test(skill))continue;
        choices.push(...enemies.map(e=>({type:"skill",skillId:skill,targetId:e.id})));
        if(enemies.some(e=>md(e,a)<=3))choices.push({type:"skill",skillId:skill});
      }
      if(!a.hasMoved){
        // Route objectives first on Direct's open ingress, then clear any actor
        // holding the exact key/exit tile using legal tactical actions.
        if(steerGoal)choices.push(...routeCandidates(a,b,steerGoal));
        const near=[...enemies].sort((x,y)=>md(x,a)-md(y,a))[0];
        if(near)choices.push(...routeCandidates(a,b,near));
      }
    }
    choices.push({type:"skip"});
    const previous=state;
    for(const command of choices){
      const next=call(encounter,state,command);
      if(!next)continue;
      commands.push(command);
      state=next;
      if(command.type==="inspect"){
        inspectTurn=previous.battle.unitTurn;
        assert.equal(next.objective.phase,"pickup");
        assert.equal(next.report,null);
      }
      if(command.type==="pickup"){
        pickupTurn=previous.battle.unitTurn;
        assert.equal(next.objective.phase,"extract");
        assert.equal(next.objective.carrierId,wantedBearer);
        assert.equal(next.battle.units.filter(u=>u.id.startsWith("dead-air-direct-")&&!previous.battle.units.some(v=>u.id===v.id)).length,stages==="direct-approach"?2:0);
        reserveChecked=true;
      }
      if(command.type==="extract") extractionTurn=previous.battle.unitTurn;
      break;
    }
    if(previous===state)throw Error("No legal action");
    if(state.battle.outcome==="ongoing"&&state.battle.units.every(e=>e.team!=="enemy"||e.defeated))
      eliminatedBeforeExtract=true;
  }
  if(adversarial==="carrier-loss"){
    assert.equal(state.battle.outcome,"defeat");
    assert.equal(state.objective.phase,"extract");
    assert.equal(state.objective.carrierId,wantedBearer);
    assert.equal(state.battle.units.find(u=>u.id===wantedBearer).defeated,true);
    assert.equal(state.report.victory,false);
  }else{
    assert.equal(state.battle.outcome,"victory",JSON.stringify({stage:state.objective,battle:state.battle},null,2));
    assert.equal(state.objective.phase,"extracted");
    assert.equal(state.report.carrierId,wantedBearer);
    assert.equal(state.report.objectiveComplete,true);
    assert.equal(state.battle.results.bonesRecovered,0);
    assert.ok(reserveChecked&&inspectTurn<pickupTurn&&pickupTurn<extractionTurn);
    assert.equal(call(encounter,state,{type:"skip"}),null);
  }
  return {outcome:state.battle.outcome,commands,inspectTurn,pickupTurn,extractionTurn,eliminatedBeforeExtract,
    carrierId:state.objective.carrierId,hostilesAtStart:initial.battle.units.filter(u=>u.team==="enemy").length};
}

for(const encounter of [direct,staged]){
  const initial=call(encounter);
  assert.equal(initial.report,null);
  assert.equal(initial.objective.phase,"inspect");
  assert.equal(initial.objective.key,null);
  assert.equal(initial.objective.extraction,null);
  assert.equal(initial.objective.carrierId,null);
  assert.equal(initial.battle.units.find(u=>u.id==="alpha").maxHp,base.combatProfileV3.alpha.hp);
  for(const command of [{type:"recover"},{type:"pickup"},{type:"extract"},{type:"inspect",unitId:"ally-02"},
    {type:"inspect"},{type:"move",c:99,r:99},{type:"skip",reward:true}]){
    assert.equal(call(encounter,initial,command),null,JSON.stringify(command));
  }
}
assert.throws(()=>call(staged,call(direct),{type:"skip"}),/invalid_dead_air_snapshot/);
const nonBase={...direct,combatProfileV3:{...base.combatProfileV3,alpha:{hp:162,atk:40,def:20,spd:18}}};
const alpha=call(nonBase).battle.units.find(u=>u.id==="alpha");
assert.deepEqual([alpha.maxHp,alpha.atk,alpha.def,alpha.spd],[162,40,20,18],"worker applies frozen profile");
assert.throws(()=>call({...direct,combatProfileV3:undefined}),/invalid_dead_air_profile/);

const directWin=play(direct,"ally-02");
const stagedWin=play(staged,"ally-03");
assert.ok(testedWrongActor);
assert.ok(directWin.inspectTurn<stagedWin.inspectTurn);
assert.ok(directWin.hostilesAtStart<stagedWin.hostilesAtStart);
assert.ok(stagedWin.eliminatedBeforeExtract,"eliminating all enemies never auto-wins");
const carrierLoss=play(direct,"ally-02","carrier-loss");
const sim=run("staged-approach","SIMULATION");
let simResult=call(sim), canonical=call(staged);
assert.deepEqual(simResult,canonical);
for(const command of stagedWin.commands){
  simResult=call(sim,simResult,command); canonical=call(staged,canonical,command);
  assert.deepEqual(simResult,canonical,"alternate run must obey the same combat rules");
}
assert.equal(simResult.report.carrierId,"ally-03");
for(const [label,result] of Object.entries({directWin,stagedWin,carrierLoss})){
  const {commands,...facts}=result;
  console.log(label,{...facts,legalCommands:commands.length});
}
if(process.env.DEAD_AIR_TRACE==="1")
  console.log(JSON.stringify({direct:directWin.commands,staged:stagedWin.commands,carrierLoss:carrierLoss.commands}));
console.log("PASS: Dead Air worker, both paths, non-Alpha bearers, no eliminate shortcut, lost bearer, frozen stats, strict command order, alternate rules parity.");
