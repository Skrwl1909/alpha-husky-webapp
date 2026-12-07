import { chooseAiAction, objectiveTargetScore } from "./ai";
import type { AiAction, BattleState, Cell, CombatUnit } from "./types";
import { chebyshev, reachableCells } from "./movement";
import { availableSkills } from "./skills";
import { inSkillRange, living } from "./targeting";
import { effectiveAtk, hasStatus } from "./effects";

type Shot = Extract<AiAction, { type: "skill" }>;
type Score = (state: BattleState, caster: CombatUnit, target: CombatUnit) => number;
export type CoordinationReason = "screen" | "jam-approach" | "follow-exposure";
type Decision = { action: AiAction; reason: CoordinationReason };

const manhattan = (a: Cell, b: Cell) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
const sameCell = (a: Cell, b: Cell) => a.c === b.c && a.r === b.r;
const shot = (skillId: string, targetId: string): Shot => ({type:"skill",skillId,targetId});

/** Preserve the original AI's objective pressure and all legality checks.
 * All advantages are earned by real movement or existing status effects. */
export function coordinateSquad(
  state: BattleState, baseline: AiAction, targetScore: Score,
): Decision | null {
  const actor = state.units.find(u => u.id === state.activeId && u.team === "enemy" && !u.defeated);
  if (!actor || actor.hasActed || !["BULWARK","MARKSMAN","DISRUPTOR","SKIRMISHER"].includes(actor.archetype ?? "")) return null;
  const allies = living(state.units, "enemy");
  const foes = living(state.units, "ally");
  if (allies.length < 2 || !foes.length) return null;
  const ready = availableSkills(state, actor).filter(s => s.ready);
  const move = actor.hasMoved ? [] : reachableCells(actor, state.units);
  const marks = allies.filter(a => a.archetype === "MARKSMAN");
  const disruptive = allies.some(a => a.archetype === "DISRUPTOR");
  const o = state.objective;
  const inObjective = (cell: Cell) => o?.type === "HOLD" && manhattan(cell,o.terminal) <= o.radius;
  function admitsObjective(to: Cell): boolean {
    if (inObjective(actor) && !inObjective(to)) return false;
    if (o?.type === "RECOVER" && manhattan(actor,o.terminal) <= 1 && manhattan(to,o.terminal)>1) return false;
    if (baseline.type !== "move") return true;
    if (o?.type === "HOLD" && inObjective(baseline.to) && !inObjective(to)) return false;
    if (o?.type === "RECOVER" && manhattan(baseline.to,o.terminal) <= 1 && manhattan(to,o.terminal)>1) return false;
    return true;
  }

  if (actor.archetype === "BULWARK" && move.length && ready.some(s=>s.id==="hound-fortify")
      && (baseline.type === "skip" || (baseline.type === "skill" && baseline.skillId === "hound-fortify") ||
          (baseline.type === "move" && !baseline.then))) {
    // A real occupying body: screen only denies existing melee approaches.
    // Do not claim cover against ranged attacks (the engine has no sight blocker).
    const tasks = marks.filter(m=>chebyshev(actor,m)<=actor.move+1).flatMap(m=>foes.filter(f=>
      chebyshev(f,m)>1 && chebyshev(f,m)<=f.move+1 &&
      f.skillIds.some(id=>id==="alpha-strike"||id==="alpha-rend"||id.startsWith("pet-bite"))
    ).map(f=>({m,f})));
    const approaches = (m: CombatUnit, f: CombatUnit, units: CombatUnit[]) =>
      reachableCells(f,units).filter(c=>chebyshev(c,m)<=1).length;
    const useful = tasks.map(x=>({...x,n:approaches(x.m,x.f,state.units)})).filter(x=>x.n>0);
    const ranked = useful.length ? move.filter(admitsObjective).map(to=>{
      const context = state.units.map(u=>u.id===actor.id?{...u,...to}:u);
      const denied = useful.filter(x=>approaches(x.m,x.f,context)===0).length;
      return {to,denied};
    }).filter(x=>x.denied>0).sort((a,b)=>b.denied-a.denied ||
      manhattan(actor,a.to)-manhattan(actor,b.to)||a.to.r-b.to.r||a.to.c-b.to.c) : [];
    if (ranked[0]) return {action:{type:"move",to:ranked[0].to,then:{type:"skill",skillId:"hound-fortify"}},reason:"screen"};
    return null;
  }

  if (actor.archetype === "DISRUPTOR" && marks.length) {
    const jam = ready.find(s=>s.id==="hound-interference");
    if (!jam) return null;
    const options = [actor,...move.filter(admitsObjective)].flatMap(to=>foes.filter(f=>
      !hasStatus(f,"ATK_DOWN") && inSkillRange({...actor,...to},f,jam) &&
      marks.some(m=>chebyshev(f,m)<=f.move+1 && chebyshev(f,m)>1))
      .map(target=>({to,target,score:targetScore(state,actor,target)+effectiveAtk(target)*0.6-(sameCell(to,actor)?0:18)})))
      .sort((a,b)=>b.score-a.score||a.to.r-b.to.r||a.to.c-b.to.c||a.target.id.localeCompare(b.target.id));
    const best=options[0];
    if(best && (baseline.type==="skip" || (baseline.type==="move"&&!baseline.then) ||
        (baseline.type==="skill"&&baseline.skillId===jam.id&&baseline.targetId!==best.target.id&&sameCell(best.to,actor)))){
      const action=shot(jam.id,best.target.id);
      return {action:sameCell(best.to,actor)?action:{type:"move",to:best.to,then:action},reason:"jam-approach"};
    }
  }
  if (actor.archetype === "SKIRMISHER" && (marks.length || disruptive)) {
    const current = baseline.type==="skill" ? baseline : baseline.type==="move" ? baseline.then : undefined;
    const prepared = (f: CombatUnit) => f.statuses.some(s=>(s.source==="hound-aim"&&s.type==="DEF_DOWN") ||
      (s.source==="hound-interference"&&s.type==="SPD_DOWN"));
    const skill = ready.find(s=>s.id===(current?.skillId??"hostile-maul") && s.targetType==="ENEMY_SINGLE");
    if (!skill) return null;
    const target = foes.find(f=>f.id===current?.targetId);
    if (target && prepared(target)) return null;
    const base = target ? targetScore(state,actor,target) : -Infinity;
    const positions = current ? [baseline.type==="move"?baseline.to:actor] : [actor,...move.filter(admitsObjective)];
    const ranked=positions.flatMap(to=>foes.filter(f=>prepared(f)&&inSkillRange({...actor,...to},f,skill)&&
       targetScore(state,actor,f)>=base-12).map(target=>({to,target,score:targetScore(state,actor,target)})))
       .sort((a,b)=>b.score-a.score||manhattan(actor,a.to)-manhattan(actor,b.to)||a.to.r-b.to.r||a.to.c-b.to.c||a.target.id.localeCompare(b.target.id));
    if(ranked[0]){
      const {to,target}=ranked[0],attack=shot(skill.id,target.id);
      return{action:sameCell(to,actor)?attack:{type:"move",to,then:attack},reason:"follow-exposure"};
    }

  }
  return null;
}

/** Selected only by a versioned authority worker, never by a player command. */
export function planCoordinatedEnemy(state: BattleState): AiAction {
  const baseline = chooseAiAction(state);
  return coordinateSquad(state, baseline, objectiveTargetScore)?.action ?? baseline;
}
