import {planFieldCombatEnemy} from "./fieldCombatEvolution";
import {objectiveTargetScore} from "./ai";
import {availableSkills} from "./skills";
import {inSkillRange,living} from "./targeting";
import {hasStatus} from "./effects";
import {chebyshev,reachableCells,inBounds} from "./movement";
import type {AiAction,BattleState,Cell,CombatUnit} from "./types";

const md=(a:Cell,b:Cell)=>Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
const same=(a:Cell,b:Cell)=>a.c===b.c&&a.r===b.r;
const key=(a:Cell)=>a.c+","+a.r;
const ordered=(a:Cell,b:Cell)=>a.r-b.r||a.c-b.c;
const place=(us:CombatUnit[],id:string,p:Cell)=>us.map(u=>u.id===id?{...u,...p}:u);
const positions=(u:CombatUnit,us:CombatUnit[],range=u.move)=>[u,...reachableCells(u,us,range)];
const action=(a:CombatUnit,p:Cell,then?:Extract<AiAction,{type:"skill"}>):AiAction=>same(a,p)?then??{type:"skip"}:{type:"move",to:p,...(then?{then}:{})};
function escapeDistance(courier:CombatUnit,units:CombatUnit[],exit:Cell){
  // Same orthogonal occupied-cell routing as the existing courier. Start at the
  // exit so an occupied exit can still be approached, not illegally entered.
  const occupied=new Set(units.filter(u=>!u.defeated&&u.id!==courier.id).map(key));
  const map=new Map([[key(exit),0]]),q=[exit];
  for(let i=0;i<q.length;i++){
    const p=q[i],d=map.get(key(p))!;
    for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const n={c:p.c+dc,r:p.r+dr};
      if(!inBounds(n.c,n.r)||occupied.has(key(n))||map.has(key(n)))continue;
      map.set(key(n),d+1);q.push(n);
    }
  }
  return (p:Cell)=>map.get(key(p))??Infinity;
}
function attackingPositions(b:BattleState,u:CombatUnit,units:CombatUnit[],target:CombatUnit){
  const skills=availableSkills(b,u).filter(s=>s.ready&&s.targetType==="ENEMY_SINGLE"&&s.effects.some(e=>e.kind==="damage"));
  return positions(u,units).filter(p=>skills.some(s=>inSkillRange({...u,...p},target,s)));
}
function recoveryApproaches(u:CombatUnit,units:CombatUnit[],terminal:Cell){
  return positions(u,units).filter(p=>md(p,terminal)<=(u.recoverRange||1));
}
/** Visible route pressure: no new effects, no line-of-sight claim, objective
 * rules unchanged. Guard actual available approach tiles; escort only when
 * a real attack approach disappears and the courier's progress is not harmed. */
export function planRoutePressureEnemy(b:BattleState):AiAction{
  const fallback=planFieldCombatEnemy(b),o=b.objective;
  const a=b.units.find(u=>u.id===b.activeId);
  if(!a||a.team!=="enemy"||a.defeated||a.hasActed||!o||!(o.type==="RECOVER"||o.type==="INTERCEPT"))return fallback;
  const foes=living(b.units,"ally"),enemies=living(b.units,"enemy");
  const cells=a.hasMoved?[a]:positions(a,b.units),ready=availableSkills(b,a).filter(s=>s.ready);
  const guard=ready.find(s=>s.id==="hound-fortify");
  const courier=o.type==="INTERCEPT"?enemies.find(u=>u.id===o.targetId):undefined;
  const attempts=(u:CombatUnit,us:CombatUnit[])=>o.type==="RECOVER"?recoveryApproaches(u,us,o.terminal):courier?attackingPositions(b,u,us,courier):[];
  const before=foes.map(u=>({u,paths:attempts(u,b.units).length}));
  const urgent=(u:CombatUnit)=>o.type==="RECOVER"?(recoveryApproaches(u,b.units,o.terminal).length>0||md(u,o.terminal)<=u.move+2):!!courier&& (attackingPositions(b,u,b.units,courier).length>0||md(u,o.exit)<=u.move+2);
  // Keep the same shortest-path incentive, choose safe equal-progress routes
  // using visible opposing attack ranges. No extra movement or escape speed.
  if(courier&&a.id===courier.id&&o.type==="INTERCEPT"&&!a.hasMoved){
    const distance=escapeDistance(courier,b.units,o.exit);
    const d=distance(a),ranked=cells.filter(p=>distance(p)<d).map(p=>{
      const moved=place(b.units,a.id,p),target={...courier,...p};
      const exposed=foes.filter(u=>attackingPositions(b,u,moved,target).length>0).length;
      const melee=foes.filter(u=>chebyshev(u,p)<=1).length;
      const space=foes.reduce((sum,u)=>sum+Math.min(5,chebyshev(u,p)),0);
      return{p,d:distance(p),exposed,melee,space};
    }).sort((x,y)=>x.d-y.d||x.exposed-y.exposed||x.melee-y.melee||y.space-x.space||ordered(x.p,y.p));
    if(ranked.length&&fallback.type==="move"&&!fallback.then)return{type:"move",to:ranked[0].p};
    return fallback;
  }
  if(a.archetype==="BULWARK"||a.archetype==="SKIRMISHER"){
    const baseDistance=courier&&o.type==="INTERCEPT"?escapeDistance(courier,b.units,o.exit)(courier):0;
    const ranked=cells.map(p=>{
      const units=place(b.units,a.id,p);
      if(courier&&o.type==="INTERCEPT"){
        const dist=escapeDistance(courier,units,o.exit)(courier);
        if(dist>baseDistance)return null;
      }
      const denied=before.reduce((s,x)=>{const after=attempts(x.u,units).length;return s+Math.max(0,x.paths-after)*(after===0?14:3)-Math.max(0,after-x.paths)*4;},0);
      const target=o.type==="RECOVER"?o.terminal:courier!;
      if(!target)return null;
      const adjacent=foes.filter(f=>chebyshev(f,p)<=1&&urgent(f));
      return{p,denied,near:md(p,target),adjacent,score:denied*3-md(p,target)*4+adjacent.length*8};
    }).filter((x):x is NonNullable<typeof x>=>!!x).sort((x,y)=>y.score-x.score||ordered(x.p,y.p));
    const pick=ranked[0],stay=ranked.find(x=>same(x.p,a));
    if(pick){
      const isRecovery=o.type==="RECOVER";
      // Guard the approach before the runner reaches the signal window. Use a
      // real reachable destination, never pretend that melee blocks ranged LOS.
      const advance=isRecovery?pick.near<=2&&pick.near<(stay?.near??Infinity):pick.denied>0&&pick.score>(stay?.score??-Infinity);
      if(!same(pick.p,a)&&advance&&(pick.denied>0||isRecovery)){
        return action(a,pick.p,guard&&!hasStatus(a,"GUARD")?{type:"skill",skillId:guard.id}:undefined);
      }
      const attack=ready.find(s=>s.id==="hostile-strike");
      if(attack){
        const victim=foes.filter(f=>urgent(f)&&inSkillRange(a,f,attack)).sort((x,y)=>objectiveTargetScore(b,a,y)-objectiveTargetScore(b,a,x)||x.id.localeCompare(y.id))[0];
        if(victim)return{type:"skill",skillId:attack.id,targetId:victim.id};
      }
      if(isRecovery&&stay&&stay.near<=1&&guard&&!hasStatus(a,"GUARD"))return{type:"skill",skillId:guard.id};
    }
  }
  if(a.archetype==="MARKSMAN"){
    const pulse=ready.find(s=>s.id==="hound-pulse"),aim=ready.find(s=>s.id==="hound-aim");
    const choices=cells.flatMap(p=>[pulse,aim].flatMap(s=>s?foes.filter(f=>urgent(f)&&inSkillRange({...a,...p},f,s)).map(f=>{
      const still=same(a,p);
      // A real fixed firing lane should act rather than book another move that
      // is canceled by a basic advance. Telegraph the existing special.
      const score=objectiveTargetScore(b,a,f)+(still?22:0)+(s.id==="hound-pulse"&&still?28:0)+(s.id==="hound-aim"&&!hasStatus(f,"DEF_DOWN")?12:0)
        +(o.type==="INTERCEPT"&&courier?Math.min(20,attackingPositions(b,f,b.units,courier).length*4):0)-foes.filter(u=>chebyshev(u,p)<=1).length*12;
      return{p,s,f,score};
    }):[])).sort((x,y)=>y.score-x.score||ordered(x.p,y.p)||x.f.id.localeCompare(y.f.id)||x.s.id.localeCompare(y.s.id));
    const best=choices[0];
    if(best)return action(a,best.p,{type:"skill",skillId:best.s.id,targetId:best.f.id});
  }
  return fallback;
}
