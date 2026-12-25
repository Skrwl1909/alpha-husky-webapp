import type { BattleState, AiAction } from "./types";
import type { HoundsCadence } from "./houndsCadence";
import { planCoordinatedEnemy } from "./squadCoordination";
import { planRelayHoldEnemy } from "./relayHoldDepthPolicy";
import { objectiveTargetScore } from "./ai";
import { availableSkills } from "./skills";
import { inSkillRange, living } from "./targeting";
import { hasStatus } from "./effects";
import { chebyshev,reachableCells } from "./movement";

/** Shared Field Ops policy, not a new mission, new action or combat ruleset.
 * Keep the proven HOLD policy. Other existing objectives retain their normal
 * pressure/escape logic, and only recover a legal stationary Marksman action
 * when the previous AI would waste a movement-only turn. */
export function planFieldCombatEnemy(state: BattleState): AiAction {
  if (state.objective?.type === "HOLD") return planRelayHoldEnemy(state);
  const baseline=planCoordinatedEnemy(state);
  const actor=state.units.find(u=>u.id===state.activeId);
  if (!actor || actor.team!=="enemy" || actor.defeated || actor.hasActed) return baseline;
  const targets=living(state.units,"ally");
  const o=state.objective;
  const body=actor.archetype==="BULWARK"||actor.archetype==="SKIRMISHER";
  const ready=availableSkills(state,actor).filter(s=>s.ready);
  const moves=actor.hasMoved?[]:reachableCells(actor,state.units);
  const md=(a:{c:number,r:number},b:{c:number,r:number})=>Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
  const guard=ready.find(s=>s.id==="hound-fortify");
  // RECOVER is route denial, not a kill counter. Existing melee bodies close
  // a genuinely reachable entry as the player approaches, and don't vacate
  // an occupied relay just to chase an incidental target.
  if (body&&o?.type==="RECOVER"&&targets.some(t=>md(t,o.terminal)<=4)) {
    const d=md(actor,o.terminal);
    const current=ready.filter(s=>s.targetType==="ENEMY_SINGLE").flatMap(s=>targets.filter(t=>inSkillRange(actor,t,s)).map(t=>({s,t,value:objectiveTargetScore(state,actor,t)}))).sort((a,b)=>b.value-a.value||a.t.id.localeCompare(b.t.id)||a.s.id.localeCompare(b.s.id))[0];
    if (d<=1 && baseline.type==="move"&&md(baseline.to,o.terminal)>1)
      return current?{type:"skill",skillId:current.s.id,targetId:current.t.id}:guard&&!hasStatus(actor,"GUARD")?{type:"skill",skillId:guard.id}:{type:"skip"};
    if(d>1){
      const anchor=moves.filter(c=>md(c,o.terminal)<d).sort((a,b)=>md(a,o.terminal)-md(b,o.terminal)||a.r-b.r||a.c-b.c)[0];
      if(anchor&&md(anchor,o.terminal)<=1)return {type:"move",to:anchor,...(guard&&!hasStatus(actor,"GUARD")?{then:{type:"skill" as const,skillId:guard.id}}:{})};
    }
  }
  // INTERCEPT: an escort may physically screen a melee approach only if
  // it leaves the courier's existing shortest progress toward the exit intact.
  if(body&&o?.type==="INTERCEPT"&&moves.length&&(baseline.type==="skip"||baseline.type==="move"&&!baseline.then||baseline.type==="skill"&&baseline.skillId==="hound-fortify")){
    const courier=state.units.find(u=>u.id===o.targetId&&!u.defeated);
    if(courier){
      const advance=(units:typeof state.units)=>Math.min(md(courier,o.exit),...reachableCells(courier,units).map(c=>md(c,o.exit)));
      const pathBefore=advance(state.units);
      const melee=targets.filter(t=>chebyshev(t,courier)>1&&chebyshev(t,courier)<=t.move+1);
      const routes=(units:typeof state.units)=>melee.reduce((n,t)=>n+reachableCells(t,units).filter(c=>chebyshev(c,courier)<=1).length,0);
      const before=routes(state.units);
      const best=moves.filter(c=>chebyshev(c,courier)<=1).map(c=>{const units=state.units.map(u=>u.id===actor.id?{...u,...c}:u);return{c,denied:before-routes(units),advance:advance(units)};}).filter(x=>x.denied>0&&x.advance<=pathBefore).sort((a,b)=>b.denied-a.denied||a.c.r-b.c.r||a.c.c-b.c.c)[0];
      if(best)return {type:"move",to:best.c,...(guard&&!hasStatus(actor,"GUARD")?{then:{type:"skill" as const,skillId:guard.id}}:{})};
    }
  }
  if (actor.archetype!=="MARKSMAN" || !(baseline.type==="skip" || (baseline.type==="move"&&!baseline.then))) return baseline;
  const alternatives=availableSkills(state,actor).filter(s=>s.ready && ["hound-aim","hound-pulse"].includes(s.id))
    .flatMap(s=>targets.filter(t=>inSkillRange(actor,t,s)).map(t=>({s,t,value:objectiveTargetScore(state,actor,t)+(s.id==="hound-aim"&&!hasStatus(t,"DEF_DOWN")?22:0)})))
    .sort((a,b)=>b.value-a.value || a.t.id.localeCompare(b.t.id) || a.s.id.localeCompare(b.s.id));
  return alternatives.length?{type:"skill",skillId:alternatives[0].s.id,targetId:alternatives[0].t.id}:baseline;
}

/** Existing cadence semantics: relay pressure, pursuit, or escort screen. */
export function fieldCombatCadence(missionId:string,tier?:string): HoundsCadence {
  if (missionId==="field-relay-intercept") return "screen";
  if ((missionId==="field-squad-survival"||missionId==="field-rearguard")&&tier==="advanced") return "pursuit";
  return "objective";
}
