import assert from "node:assert/strict";
import {createServer} from "vite";
import {writeFile} from "node:fs/promises";
const s=await createServer({configFile:false,resolve:{preserveSymlinks:true},server:{middlewareMode:true,hmr:false},appType:"custom"});
try{
const {RelaySiegePractice}=await s.ssrLoadModule("/tactical-ops-src/combat/relaySiegePractice.ts");
const {availableSkills}=await s.ssrLoadModule("/tactical-ops-src/combat/skills.ts");
const {reachableCells,chebyshev}=await s.ssrLoadModule("/tactical-ops-src/combat/movement.ts");
const {getSkill}=await s.ssrLoadModule("/tactical-ops-src/data/skills.ts");
const {resolveGrowthSkill}=await s.ssrLoadModule("/tactical-ops-src/data/playerGrowth.ts");
const {validTargetIds}=await s.ssrLoadModule("/tactical-ops-src/combat/targeting.ts");
const {effectiveAtk,incomingDamageMultiplier}=await s.ssrLoadModule("/tactical-ops-src/combat/effects.ts");
const {mitigatedDamage}=await s.ssrLoadModule("/tactical-ops-src/combat/damage.ts");
const dist=(a,b)=>Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
const presets=["nearest","burst","intercept","team","holdTile","passive"];
function choose(v,style){
 const b=v.battle,a=b.units.find(u=>u.id===b.activeId),allies=b.units.filter(u=>u.team==="ally"&&!u.defeated),foes=b.units.filter(u=>u.team==="enemy"&&!u.defeated);
 assert(a?.team==="ally"&&!a.defeated);
 if(style==="passive")return{type:"skip"};
 const runner=foes.find(u=>u.id===b.objective.targetId)||foes[0],relay=b.objective.exit;if(!runner)return{type:"skip"};
 const moves=a.hasMoved?[]:reachableCells(a,b.units);
 if(style==="holdTile"){
  const p=moves.slice().sort((x,y)=>dist(x,relay)-dist(y,relay))[0];
  if(p&&dist(p,relay)<dist(a,relay))return{type:"move",...p};return{type:"skip"};
 }
 const locks=v.threats;
 const ready=availableSkills(b,a).filter(x=>x.ready);
 const normal=ready.find(x=>x.slot==="A1");
 const targetChoices=p=>ready.map(sk=>({sk,d:resolveGrowthSkill(getSkill(sk.id),a.growth),targets:validTargetIds(b.units.map(u=>u.id===a.id?{...u,...p}:u),{...a,...p},resolveGrowthSkill(getSkill(sk.id),a.growth))})).filter(x=>x.d.targetType==="ENEMY_SINGLE");
 const isNearest=style==="nearest", isBurst=style==="burst";
 let attack=targetChoices(a).flatMap(x=>foes.filter(f=>x.targets.includes(f.id)).map(t=>({t,s:x.sk,d:x.d})));
 const priority=style==="intercept"||style==="team";
 if(isNearest)attack=attack.filter(x=>x.s.slot==="A1");
 const hit=(d,t)=>d.effects.filter(e=>e.kind==="damage").reduce((sum,k)=>sum+Math.round(mitigatedDamage(effectiveAtk(a),k.multiplier??1,t)*incomingDamageMultiplier(t)),0);
 if(style==="team"){
  const howl=ready.find(x=>x.id==="alpha-howl");if(howl&&allies.filter(u=>u.id!==a.id&&chebyshev(a,u)<=2&&!u.statuses.some(s=>s.type==="ATK_UP")).length>=2&&!(runner&&dist(runner,relay)<=3))return{type:"skill",skillId:howl.id};
  const slow=attack.find(x=>x.t.id===runner?.id&&x.d.effects.some(e=>e.status==="SPD_DOWN")&&!runner.statuses.some(s=>s.type==="SPD_DOWN")&&runner.hp>hit(x.d,runner)&&dist(runner,relay)<=4);
  if(slow)return{type:"skill",skillId:slow.s.id,targetId:runner.id};
  const threat=attack.find(x=>x.s.id==="u02-suppress"&&locks.some(t=>t.enemyId===x.t.id)&&x.t.id!==runner?.id&&dist(runner,relay)>3);
  if(threat)return{type:"skill",skillId:threat.s.id,targetId:threat.t.id};
 }
 if(priority&&!a.hasMoved&&runner&&!attack.some(x=>x.t.id===runner.id)){
   const p=moves.map(p=>({p,hits:targetChoices(p).some(x=>x.targets.includes(runner.id)),d:dist(p,runner)})).filter(x=>x.hits).sort((x,y)=>x.d-y.d||dist(x.p,relay)-dist(y.p,relay))[0];
   if(p)return{type:"move",...p.p};
 }
 if(attack.length){
  attack.sort((x,y)=>isNearest?dist(a,x.t)-dist(a,y.t)||x.t.hp-y.t.hp:
   priority?(Number(y.t.id===runner?.id)-Number(x.t.id===runner?.id))*100+
    Math.min(y.t.hp,hit(y.d,y.t))-Math.min(x.t.hp,hit(x.d,x.t))+
    (Number(hit(y.d,y.t)>=y.t.hp)-Number(hit(x.d,x.t)>=x.t.hp))*20:
   Math.min(y.t.hp,hit(y.d,y.t))-Math.min(x.t.hp,hit(x.d,x.t))||dist(a,x.t)-dist(a,y.t));
  return{type:"skill",skillId:attack[0].s.id,targetId:attack[0].t.id};
 }
 if(!a.hasMoved){
  const target=priority?runner:foes.slice().sort((x,y)=>dist(a,x)-dist(a,y))[0];
  const p=moves.map(p=>({p,hit:targetChoices(p).some(x=>(!isNearest||x.sk.slot==="A1")&&x.targets.includes(target.id)),d:dist(p,target)})).sort((x,y)=>Number(y.hit)-Number(x.hit)||x.d-y.d||x.p.r-y.p.r||x.p.c-y.p.c)[0];
  if(p&&(p.hit||p.d<dist(a,target)))return{type:"move",...p.p};
 }
 return{type:"skip"};
}
const records=[];
for(const formation of ["north","south"])for(const style of presets){
 const run=new RelaySiegePractice(formation);let v=run.view(),initial=v,damage=0;const tape=[],cuts=[];
 for(let i=0;i<200&&v.status==="ACTIVE";i++){
  const cmd=choose(v,style),wave=v.wave,prior=v.integrity;const next=run.command(cmd);assert(next,JSON.stringify({style,formation,cmd,i}));
  const events=next.frames.flatMap(f=>f.events);damage+=events.filter(e=>e.type==="damage"&&next.battle.units.some(u=>u.id===e.unitId&&u.team==="ally")).reduce((n,e)=>n+(e.amount||0),0);
  tape.push({command:cmd,wave:next.wave,integrity:next.integrity,stopped:next.stopped,breaches:next.breaches,status:next.status,
    active:next.battle.activeId,turn:next.battle.unitTurn,hp:next.battle.units.map(u=>[u.id,u.hp,u.c,u.r]),events,threats:next.threats});
  if(wave!==next.wave||next.status!=="ACTIVE")cuts.push({wave,integrity:next.integrity,stopped:next.stopped,breaches:next.breaches,actions:i+1,hp:next.battle.units.filter(u=>u.team==="ally").map(u=>[u.id,u.hp]),events:events.filter(e=>e.type==="ticker").map(e=>e.text)});
  if(prior!==next.integrity)assert(next.integrity===prior-1);
  v=next;
 }
 const rec={formation,style,initial:initial.battle.units.map(u=>[u.id,u.hp,u.c,u.r]),status:v.status,stopped:v.stopped,breaches:v.breaches,integrity:v.integrity,actions:tape.length,damage,hp:v.battle.units.filter(u=>u.team==="ally").map(u=>[u.id,u.hp]),cuts,tape,bone:v.battle.results?.bonesRecovered};
 console.log(JSON.stringify({...rec,initial:undefined,tape:undefined}));records.push(rec);
}
const find=(f,p)=>records.find(r=>r.formation===f&&r.style===p);
for(const f of ["north","south"]){
 const a=find(f,"intercept"),b=find(f,"team"),greedy=find(f,"nearest"),passive=find(f,"passive"),camp=find(f,"holdTile");
 assert.equal(a.status,"VICTORY");assert.equal(b.status,"VICTORY");assert.equal(a.integrity,2);assert.equal(b.integrity,2);
 assert(a.actions!==b.actions||JSON.stringify(a.tape.map(x=>x.command))!==JSON.stringify(b.tape.map(x=>x.command)));
 assert.equal(passive.status,"DEFEAT");assert.equal(camp.status,"DEFEAT");assert.equal(passive.integrity,0);assert.equal(camp.integrity,0);
 assert(passive.hp.some(([,hp])=>hp>0));assert(camp.hp.some(([,hp])=>hp>0));
 assert(greedy.damage>Math.min(a.damage,b.damage)||greedy.integrity<2);
}
assert(records.every(r=>r.status!=="ACTIVE"&&r.bone===0));
if(process.env.RELAY_SIEGE_MATRIX_OUT)await writeFile(process.env.RELAY_SIEGE_MATRIX_OUT,JSON.stringify({records},null,2));
console.log("Relay Siege: 12 deterministic policy runs, two viable approaches per formation, passive/camp breach defeat, zero payout PASS");
}finally{await s.close();}
