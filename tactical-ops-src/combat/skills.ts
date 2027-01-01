import {rtThrustSkill,type RTThrustPolicy} from "./rtThrustPolicy";
import {prototypeBehaviorId} from "../data/permanentSkillCatalog";
import { supportCooldownExtra } from "./missionRules";
import type { BattleEvent, BattleState, Cell, CombatUnit, SkillDef } from "./types";
import { applyStatus, effectiveAtk, incomingDamageMultiplier, STATUS_LABEL, cancelInvalidGuardian } from "./effects";
import { computeHeal, mitigatedDamage } from "./damage";
import { applyGearOffense, applyGearGuard } from "./gearImpactV31";
import { resolveSkillTargets, skillGeometryCells, skillNeedsTargetPick, validTargetIds } from "./targeting";
import { inBounds } from "./movement";
import { getSkill } from "../data/skills";
import { canonicalGrowthSkillId, resolveGrowthSkill } from "../data/playerGrowth";

export function unitSkills(unit: CombatUnit): SkillDef[] {
  return unit.skillIds.map((id) => resolveGrowthSkill(getSkill(id), unit.growth));
}

export function cooldownLeft(unit: CombatUnit, skillId: string): number {
  return Math.max(0, unit.cooldowns[skillId] ?? 0);
}

export function skillReady(unit: CombatUnit, skill: SkillDef): boolean {
  return cooldownLeft(unit, skill.id) <= 0;
}

function patch(units: CombatUnit[], id: string, fn: (u: CombatUnit) => CombatUnit): CombatUnit[] {
  return units.map((u) => (u.id === id ? fn(u) : u));
}

export function applySkill(
  state: BattleState,
  skillId: string,
  targetId?: string | null,
  cell?: Cell | null,
  mode?: "realtime",
  rtThrustPolicy: RTThrustPolicy = "baseline",
): { state: BattleState; events: BattleEvent[]; ok: boolean; reason?: string } {
  const caster = state.units.find((u) => u.id === state.activeId);
  if (!caster || caster.defeated || caster.hasActed) {
    return { state, events: [], ok: false, reason: "no-actor" };
  }
  if (!caster.skillIds.includes(skillId)) {
    return { state, events: [], ok: false, reason: "unknown-skill" };
  }
  const authored = rtThrustSkill(resolveGrowthSkill(getSkill(skillId), caster.growth),rtThrustPolicy);
  const skill = mode === "realtime" && authored.realtime ? {
    ...authored,
    cooldownMax: authored.realtime.cooldown,
    effects: authored.effects.map(spec => spec.kind === "status" ? {
      ...spec, duration: Math.max(1, Math.round((spec.duration ?? 1) * authored.realtime!.durationScale * 10) / 10),
    } : spec),
  } : authored;
  if (!skillReady(caster, skill)) {
    return { state, events: [], ok: false, reason: "cooldown" };
  }
  if (skillNeedsTargetPick(skill) && !targetId && !cell) {
    return { state, events: [], ok: false, reason: "need-target" };
  }
  const hits = resolveSkillTargets(state.units, caster, skill, targetId, cell);
  if (skillNeedsTargetPick(skill) && hits.length === 0) {
    return { state, events: [], ok: false, reason: "invalid-target" };
  }
  if (!skillNeedsTargetPick(skill) && skill.targetType !== "SELF" && hits.length === 0) {
    // AoE with no one in radius still spends the action (howl with only self is ok because self is ally)
  }

  const events: BattleEvent[] = [];
  // Targetability proof compares the same accepted sidegrade/mastery without invested ranks.
  const unranked = resolveGrowthSkill(getSkill(skillId), caster.growth ? { ...caster.growth, ranks: {} } : undefined);
  const baselineTargets = resolveSkillTargets(state.units, caster, unranked, targetId, cell);
  const addedReach = skill.targetType === unranked.targetType
    ? hits.filter(h => !baselineTargets.some(b => b.id === h.id)) : [];
  let units = state.units.map((u) => ({
    ...u,
    statuses: u.statuses.map((s) => ({ ...s })),
    cooldowns: { ...u.cooldowns },
  }));
  let hostilesEliminated = state.hostilesEliminated;
  let damageTaken = state.damageTaken;

  const primary = targetId ? units.find((u) => u.id === targetId) : hits[0];
  const atk = effectiveAtk(caster);

  const nameFor = (id: string) => units.find((u) => u.id === id)?.name ?? id;
  const targetLabel = primary ? nameFor(primary.id) : skill.targetType === "SELF" ? caster.name : "squad";
  // Capture the genuine anchor used by targeting, not the first recipient.
  // Only the three area training skills author this presentation-only payload.
  // AREA_RADIUS uses the valid chosen cell before the target unit, exactly
  // like its resolver. Grid clipping belongs to the presentation board.
  const behaviorId=prototypeBehaviorId(skillId);
  const areaTraining = behaviorId==="alpha-frostfang-sweep-training-v1" ||
    behaviorId==="cnc-frostlock-training-v1" || behaviorId==="shadow-sanctuary-pulse-training-v1" || behaviorId==="cnc-piercing-advance-training-v1" || behaviorId==="alpha-dominance-training-v1";
  const aim = areaTraining
    ? skill.targetType==="ENEMY_AOE" ? caster : skill.targetType==="AREA_RADIUS" && cell && inBounds(cell.c,cell.r)
      ? {c:cell.c,r:cell.r}
      : state.units.find(u=>u.id===targetId)
    : undefined;
  events.push({
    type: "ticker",
    ...(aim?{trainingFootprint:{aim:{c:aim.c,r:aim.r},cells:skillGeometryCells(caster,skill,aim)}}:{}),
    text: `${caster.name}  ·  ${skill.name}${targetLabel && targetLabel !== caster.name ? `  →  ${targetLabel}` : ""}`,
  });

  const recipientsFor = (on: SkillDef["effects"][number]["on"]): CombatUnit[] => {
    if (on === "self") return [units.find((u) => u.id === caster.id)!];
    if (on === "primary") {
      const t = primary ? units.find((u) => u.id === primary.id) : units.find((u) => u.id === caster.id);
      return t ? [t] : [];
    }
    if (on === "aoe_allies") return hits.filter((h) => h.team === caster.team).map((h) => units.find((u) => u.id === h.id)!);
    if (on === "aoe_enemies") return hits.filter((h) => h.team !== caster.team).map((h) => units.find((u) => u.id === h.id)!);
    return hits.map((h) => units.find((u) => u.id === h.id)!).filter(Boolean);
  };

  const chainScales = skill.geometry?.shape === "chain" || skill.geometry?.shape === "line" ? skill.geometry.scales : null;
  for (const spec of skill.effects) {
    const rec = recipientsFor(spec.on ?? "hits").filter(Boolean);
    for (const raw of rec) {
      const current = units.find((u) => u.id === raw.id);
      if (!current || current.defeated) continue;
      const original = state.units.find(u => u.id === current.id)!;
      if (spec.condition === "stationary" && caster.hasMoved || spec.condition === "moved" && !caster.hasMoved) continue;
      if (spec.requiresStatus && !original.statuses.some(s => s.type === spec.requiresStatus && s.duration > 0)) continue;
      if (spec.maxHpRatio !== undefined && original.hp / original.maxHp > spec.maxHpRatio) continue;
      // Geometry order comes from the immutable pre-cast state. A chain's
      // first/second/third impact scales cannot depend on event order, deaths,
      // or rendering. Self/non-chain recipients retain the original value.
      const hop = chainScales ? hits.findIndex(h => h.id === current.id) : -1;
      const effectScale = chainScales && hop >= 0 ? chainScales[Math.min(hop,chainScales.length-1)] : 1;
      if (spec.kind === "damage") {
        const scaledMultiplier = (spec.multiplier ?? 1) * effectScale;
        const mult=skill.geometry?.shape==="line"?Number(scaledMultiplier.toFixed(12)):scaledMultiplier;
        let dmg = mitigatedDamage(atk, mult, current);
        // Accrued from the server-frozen profile, never live inventory.
        const striker = units.find(u => u.id === caster.id)!;
        const offense = applyGearOffense(dmg, striker);
        dmg = offense.damage;
        if (offense.carry !== undefined) {
          units = patch(units, caster.id, u => ({...u, gearOffenseCarryV31: offense.carry}));
        }
        const withoutGuard = dmg;
        const normalGuard=incomingDamageMultiplier(current);
        // Only direct hostile damage that actually gains mitigation qualifies.
        // Guard and the prepared reaction do not multiply; a stronger/equal
        // ordinary Guard leaves the reaction ready until expiry.
        const guardian=current.statuses.find(s=>s.type==="PACK_GUARDIAN"&&s.duration>0&&
          units.some(src=>src.id===s.guardianSourceId&&!src.defeated&&src.team===current.team&&src.id!==current.id));
        const normalDmg=Math.max(1,Math.round(dmg*normalGuard));
        const protectedDmg=guardian?Math.max(1,Math.round(dmg*Math.min(normalGuard,1-Math.min(.5,Math.max(0,guardian.value))))):normalDmg;
        const actualSaved=guardian&&caster.team!==current.team&&protectedDmg<normalDmg?
          applyGearGuard(normalDmg,current).damage-applyGearGuard(protectedDmg,current).damage:0;
        const consumed=actualSaved>0;
        dmg=consumed?protectedDmg:normalDmg;
        if(consumed&&guardian){
          units=patch(units,current.id,u=>({...u,statuses:u.statuses.filter(s=>s.id!==guardian.id)}));
          events.push({type:"status",unitId:current.id,amount:actualSaved,text:"PACK GUARDIAN · BLOCKED",kind:"guard",
            guardianReaction:"consumed",guardianSourceId:guardian.guardianSourceId,
            buildEvidence:`PACK GUARDIAN prevented ${actualSaved} damage to ${current.name}.`});
        }
        const guard = applyGearGuard(dmg, current);
        dmg = guard.damage;
        if (guard.carry !== undefined) {
          units = patch(units, current.id, u => ({...u, gearGuardCarryV31: guard.carry}));
        }
        const hp = Math.max(0, current.hp - dmg);
        const defeated = hp <= 0;
        if (current.team === "ally") damageTaken += dmg;
        if (defeated && current.team === "enemy" && !current.defeated) hostilesEliminated += 1;
        units = patch(units, current.id, (u) => ({
          ...u,
          hp,
          defeated,
          statuses: defeated ? [] : u.statuses,
        }));
        if (spec.atlasSource) events.push({type:"info", unitId:current.id, text:spec.atlasSource, buildEvidence:`${spec.atlasSource}: ${dmg} damage`});
        events.push({ type: "damage", unitId: current.id, amount: dmg, text: `-${dmg}`, kind: "dmg",
          ...(offense.bonus > 0 && caster.defId === "alpha" ? {buildEvidence: `ALPHA equipment impact dealt +${offense.bonus} damage.`} :
            guard.saved > 0 && current.defId === "alpha" ? {buildEvidence: `ALPHA equipment impact prevented ${guard.saved} damage.`} :
            current.team === "ally" && withoutGuard > dmg ? { buildEvidence: `${current.name}: GUARD prevented ${withoutGuard - dmg} damage${withoutGuard >= current.hp && hp > 0 ? "; survived the blow" : ""}.` } : {}) });
        if (defeated) {
          if(guardian&&!consumed)events.push({type:"expire",unitId:current.id,text:"PACK GUARDIAN canceled",kind:"info",guardianReaction:"canceled",guardianSourceId:guardian.guardianSourceId});
          events.push({ type: "defeat", unitId: current.id, text: "DOWN", kind: "info" });
        }
      } else if (spec.kind === "heal") {
        const healed = computeHeal((spec.base ?? 0) * effectScale, (spec.scale ?? 0) * effectScale, atk, current);
        if (healed > 0) {
          units = patch(units, current.id, (u) => ({ ...u, hp: Math.min(u.maxHp, u.hp + healed) }));
          events.push({ type: "heal", unitId: current.id, amount: healed, text: `+${healed}`, kind: "heal",
            ...(caster.team === "ally" ? { buildEvidence: `${caster.name} ${skill.name}: restored ${healed} HP to ${current.name}.` } : {}) });
        }
      } else if (spec.kind === "status" && spec.status) {
        const dur = spec.duration ?? 1;
        const val = (spec.value ?? 0) * effectScale;
        if(spec.status==="PACK_GUARDIAN"){
          // Never refresh or stack a reaction. Target validation rejects it
          // before a turn is spent; keep the same guard in effect execution.
          if(current.statuses.some(s=>s.type==="PACK_GUARDIAN"&&s.duration>0))continue;
          const result=applyStatus(current,"PACK_GUARDIAN",skill.id,dur,Math.min(.5,Math.max(0,val)));
          const prepared={...result.unit,statuses:result.unit.statuses.map(s=>s.id===result.applied.id?{...s,guardianSourceId:caster.id}:s)};
          units=patch(units,current.id,()=>prepared);
          events.push({type:"status",unitId:current.id,text:"PACK GUARDIAN · READY",kind:"guard",guardianReaction:"prepared",guardianSourceId:caster.id});
          continue;
        }
        // A new 25% roar cannot weaken or extend a stronger existing Pressure.
        if(behaviorId==="alpha-dominance-training-v1"&&spec.status==="ATK_DOWN"&&current.statuses.some(s=>s.type==="ATK_DOWN"&&s.duration>0&&s.value>val))continue;
        const res = applyStatus(current, spec.status, skill.id, dur, val);
        if (spec.status === "GUARD" && (caster.growth?.rulesVersion ?? 1) >= 2) {
          const existing = current.statuses.find(s => s.type === "GUARD");
          const reduction = Math.max(existing ? existing.guardReduction ?? 0.5 : 0, Math.min(0.5, Math.max(0, val)));
          res.unit = { ...res.unit, statuses: res.unit.statuses.map(s => s.type === "GUARD" ? { ...s, guardReduction: reduction } : s) };
        }
        units = patch(units, current.id, () => res.unit);
        events.push({
          type: "status",
          unitId: current.id,
          text: STATUS_LABEL[spec.status],
          kind: spec.status === "GUARD" ? "guard" : "status",
          ...(caster.team === "ally" && res.unit.statuses.some(s => s.source === skill.id && s.type === spec.status)
            ? { buildEvidence: `${caster.name} ${skill.name}: ${STATUS_LABEL[spec.status]} applied to ${current.name} (${dur} ${mode==="realtime"&&authored.realtime?"simulation seconds":"personal turns"}).` } : {}),
        });
      }
    }
  }

  if (caster.defId === "alpha" && caster.team === "ally" && caster.growth?.packLink === "pack-link-v1"
      && !caster.packLinkUsed && canonicalGrowthSkillId(skill.id) === "alpha-howl") {
    const linked = hits.filter(target => target.id !== caster.id && target.team === caster.team
      && !target.defeated && Math.max(Math.abs(target.c - caster.c), Math.abs(target.r - caster.r)) <= 1);
    if (linked.length) {
      for (const target of linked) {
        const current = units.find(unit => unit.id === target.id)!;
        const existingGuard = current.statuses.find(status => status.type === "GUARD");
        const reduction = Math.max(0.25, existingGuard ? existingGuard.guardReduction ?? 0.5 : 0);
        const guarded = applyStatus(current, "GUARD", "pack-link-v1", 1, reduction).unit;
        units = patch(units, target.id, () => ({ ...guarded,
          statuses: guarded.statuses.map(status => status.type === "GUARD"
            ? { ...status, guardReduction: reduction } : status) }));
        events.push({ type: "status", unitId: target.id, text: "PACK LINK · GUARD", kind: "guard",
          buildEvidence: `PACK LINK protected ${target.name} within 1 cell for one personal turn.` });
      }
      units = patch(units, caster.id, unit => ({ ...unit, packLinkUsed: true }));
    }
  }
  if (caster.defId === "alpha" && caster.team === "ally" && caster.growth?.bloodScent === "blood-scent-v1"
      && !caster.bloodScentUsed && canonicalGrowthSkillId(skill.id) === "alpha-strike"
      && hits.some(target => target.id === targetId && !target.defeated && target.team === "enemy"
        && target.statuses.some(status => status.type === "BLEED" && status.duration > 0))) {
    const rend = caster.skillIds.find(id => canonicalGrowthSkillId(id) === "alpha-rend");
    if (rend && cooldownLeft(caster, rend) > 0) {
      const remaining = cooldownLeft(caster, rend) - 1;
      units = patch(units, caster.id, unit => ({ ...unit, bloodScentUsed: true,
        cooldowns: { ...unit.cooldowns, [rend]: remaining } }));
      const text = `BLOOD SCENT · REND cooldown ${remaining + 1} → ${remaining}`;
      events.push({ type: "ticker", text, buildEvidence: text });
    }
  }
  if (caster.team === "ally") for (const target of addedReach) {
    if (events.some(e => e.unitId === target.id && ["damage", "heal", "status"].includes(e.type))) {
      events.push({ type: "info", buildEvidence: `${caster.name} ${skill.name}: reached ${target.name} beyond the unranked ${skill.targetType === "ALLY_AOE" ? "radius" : "range"} (${Math.max(Math.abs(caster.c-target.c), Math.abs(caster.r-target.r))} cells).` });
    }
  }
  if(events.some(e=>e.type==="defeat"))units = cancelInvalidGuardian(units,events);
  units = patch(units, caster.id, (u) => ({
    ...u,
    hasActed: true,
    cooldowns: {
      ...u.cooldowns,
      [skill.id]: skill.cooldownMax + supportCooldownExtra(state.directive, caster, skill),
    },
  }));
  if (skill.cooldownMax > 0) {
    events.push({ type: "cooldown", unitId: caster.id, text: skill.name });
  }

  return {
    state: {
      ...state,
      healingActions: (state.healingActions || 0) + (caster.team === "ally" && skill.effects.some((effect) => effect.kind === "heal") ? 1 : 0),
      units,
      hostilesEliminated,
      damageTaken,
      actionSkillId: null,
      mode: "locked",
    },
    events,
    ok: true,
  };
}

export function availableSkills(state: BattleState, unit: CombatUnit): Array<SkillDef & { ready: boolean; cd: number; targets: string[] }> {
  return unitSkills(unit).map((skill) => {
    const cd = cooldownLeft(unit, skill.id);
    const ready = cd <= 0;
    return {
      ...skill,
      desc: supportCooldownExtra(state.directive, unit, skill) ? `${skill.desc} Disrupted Support: cooldown +${supportCooldownExtra(state.directive, unit, skill)}.` : skill.desc,
      ready,
      cd,
      targets: ready ? validTargetIds(state.units, unit, skill) : [],
    };
  });
}
