import { objectiveTargetScore } from "./ai";
import { planCoordinatedEnemy } from "./squadCoordination";
import { availableSkills } from "./skills";
import { reachableCells, chebyshev } from "./movement";
import { inSkillRange, living } from "./targeting";
import { hasStatus } from "./effects";
import type { AiAction, BattleState, Cell } from "./types";

/** Existing standard Relay Hold rev1 only; verified by the authoritative binding.
 * No stat, cooldown, objective, spawn or reward adjustments. */
export function planRelayHoldEnemy(state: BattleState): AiAction {
  const a=state.units.find(u=>u.id===state.activeId);
  const o=state.objective;
  if(!a || a.team!=="enemy" || a.defeated || a.hasActed || o?.type!=="HOLD" || o.relayRoute || o.relayPressure) return planCoordinatedEnemy(state);
  const foes=living(state.units,"ally"), comrades=living(state.units,"enemy");
  const dist=(p:Cell)=>Math.abs(p.c-o.terminal.c)+Math.abs(p.r-o.terminal.r);
  const moves=a.hasMoved?[]:reachableCells(a,state.units);
  const ready=availableSkills(state,a).filter(s=>s.ready);
  const same=(p:Cell)=>p.c===a.c&&p.r===a.r;
  const exposure=(p:Cell)=>foes.filter(f=>chebyshev(p,f)<=1).length;
  const withMove=(p:Cell,then?:Extract<AiAction,{type:"skill"}>):AiAction=>same(p)?then??{type:"skip"}:{type:"move",to:p,...(then?{then}:{})};
  const score=(f:typeof a)=>objectiveTargetScore(state,a,f)+(hasStatus(f,"DEF_DOWN")?14:0);
  // Bulwark is the occupying body, while the Marksman threatens its defenders.
  // A skirmisher's quick arrival creates a second lane if Bulwark is stopped.
  if(a.archetype==="BULWARK"||a.archetype==="SKIRMISHER") {
    const contesting=comrades.some(u=>u.id!==a.id&&dist(u)<=o.radius);
    const progress=moves.filter(p=>dist(p)<dist(a)).sort((x,y)=>dist(x)-dist(y)||exposure(x)-exposure(y)||x.r-y.r||x.c-y.c);
    const anchor=progress[0];
    const guard=ready.find(s=>s.id==="hound-fortify");
    if(dist(a)>o.radius && anchor && (!contesting||dist(anchor)<=o.radius)) {
      // Actually advance the body, rather than booking a move+attack next round
      // which can be canceled prior to occupying the objective.
      return withMove(anchor,guard&&!hasStatus(a,"GUARD")?{type:"skill",skillId:guard.id}:undefined);
    }
    const holder=dist(a)<=o.radius;
    const allowed=[a,...moves.filter(p=>!holder||dist(p)<=o.radius)];
    const attacks=allowed.flatMap(p=>ready.filter(s=>s.targetType==="ENEMY_SINGLE").flatMap(s=>foes.filter(f=>inSkillRange({...a,...p},f,s)).map(f=>({p,s,f,v:score(f)+(same(p)?18:0)+(s.id==="hostile-maul"?8:0)}))));
    attacks.sort((x,y)=>y.v-x.v||x.p.r-y.p.r||x.p.c-y.p.c||x.f.id.localeCompare(y.f.id)||x.s.id.localeCompare(y.s.id));
    if(holder&&guard&&!hasStatus(a,"GUARD")&&exposure(a)>=2)return{type:"skill",skillId:guard.id};
    const best=attacks[0];
    if(best)return withMove(best.p,{type:"skill",skillId:best.s.id,targetId:best.f.id});
    if(holder)return guard&&!hasStatus(a,"GUARD")?{type:"skill",skillId:guard.id}:{type:"skip"};
  }
  if(a.archetype==="MARKSMAN"){
    const aim=ready.find(s=>s.id==="hound-aim"),pulse=ready.find(s=>s.id==="hound-pulse");
    // Existing fixed-tile Aim allows a real sidestep, kill, control or protection.
    // Prefer stationary ordinary pressure over unnecessary retreat. Seek a real
    // firing lane for Aim instead of backing away from every adjacent ally.
    const options=[a,...moves].flatMap(p=>[aim,pulse].flatMap(s=>s?foes.filter(f=>inSkillRange({...a,...p},f,s)).map(f=>({p,s,f,v:score(f)+(same(p)?24:0)+(s.id==="hound-aim"&&!hasStatus(f,"DEF_DOWN")?22:0)-exposure(p)*10+(comrades.some(c=>c.id!==a.id&&chebyshev(c,f)<=c.move+1)?8:0)})):[]));
    options.sort((x,y)=>y.v-x.v||x.p.r-y.p.r||x.p.c-y.p.c||x.f.id.localeCompare(y.f.id)||x.s.id.localeCompare(y.s.id));
    const best=options[0];if(best)return withMove(best.p,{type:"skill",skillId:best.s.id,targetId:best.f.id});
  }
  return planCoordinatedEnemy(state);
}
