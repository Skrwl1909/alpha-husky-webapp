import type { BattleEvent, UnitDef } from "../combat/types";
import type { MissionDef } from "../data/operations";
import type { GrowthSnapshot } from "../data/playerGrowth";
import { growthHero, resolveGrowthSkill, canonicalGrowthSkillId } from "../data/playerGrowth";
import { getSkill } from "../data/skills";
import type { S3CombatProof } from "./s3CombatProof";
import { buildIdentity } from "./skillEffectView";

/** Read-only explanation of the equipped build, never a score or promised victory. */
export function buildFit(mission: MissionDef | null | undefined, units: readonly UnitDef[], growth?: GrowthSnapshot | null, hasIntent = false): string[] {
  if (!mission) return [];
  const rows: string[] = [];
  for (const unit of units.filter(u => u.team === "ally")) {
    const skills = unit.skillIds.map(id => resolveGrowthSkill(getSkill(id), growthHero(growth,unit.defId)));
    if (unit.defId === "alpha") {
      const howl = skills.find(s => s.name === "HOWL");
      if (howl) rows.push(`ALPHA: HOWL radius ${howl.radius}; ${howl.effects.some(e => e.status === "GUARD" && e.on === "aoe_allies") ? "GUARD covers nearby holders"
        : howl.effects.some(e => e.status === "GUARD" && e.on === "self") ? "GUARD protects Alpha"
        : growthHero(growth, unit.defId)?.packLink ? "PACK LINK can protect adjacent allies once"
        : "buff a spread-out squad; no added GUARD"}.`);
    } else if (unit.defId === "ally-02") {
      const thrust = skills.find(s => s.name === "THRUST"), pressure = skills.find(s => s.name === "PRESSURE");
      const interruption = !hasIntent ? "Locked-intent interruption is unavailable in this mission."
        : growthHero(growth, unit.defId)?.discipline === "disruptor" ? "Can cancel an interruptible locked intent."
        : "Locked-intent cancellation requires DISRUPTOR.";
      if (thrust && pressure) rows.push(`CNC: THRUST range ${thrust.maxRange}; PRESSURE range ${pressure.maxRange}, cooldown ${pressure.cooldownMax}. ${mission.objectiveType === "INTERCEPT" ? "Reach the courier before the exit." : "Time control before the enemy strike."} ${interruption}`);
    } else if (unit.defId === "ally-03") {
      const mend = skills.find(s => s.name === "MEND"), pack = skills.find(s => s.name === "PACK SUPPORT");
      if (mend && pack) rows.push(`SHADOW: MEND ${mend.targetType === "ALLY_AOE" ? `radius ${mend.radius}` : `range ${mend.maxRange}`}, cooldown ${mend.cooldownMax}; PACK radius ${pack.radius}. ${mission.objectiveType === "HOLD" ? "Cover the holder before an announced hit." : "Recover lost HP between threats."}`);
    } else if (unit.defId.startsWith("pet:")) rows.push(`PET: ${buildIdentity(unit, undefined, mission.objectiveType === "RECOVER")}.`);
  }
  const preferred = mission.objectiveType === "INTERCEPT" ? ["CNC:","PET:"] : mission.objectiveType === "RECOVER" ? ["PET:","SHADOW:"] : ["SHADOW:","ALPHA:"];
  return rows.sort((a,b) => { const score = (s: string) => { const i=preferred.findIndex(prefix=>s.startsWith(prefix));return i<0?2:i; };return score(a)-score(b); });
}
/** One actionable trade-off at the existing squad decision; not a build rating. */
export function squadDecisionPrompt(mission: Pick<MissionDef, "objectiveType">): string | null {
  switch (mission.objectiveType) {
    case "RECOVER": return "Reach the relay sooner, or bring cover while you wait for the signal.";
    case "INTERCEPT": return "Slow the courier or get a teammate ahead of its escape route.";
    case "HOLD": return "Protect your holder or pressure threats before they enter the relay zone.";
    case "SURVIVE": return "Keep every teammate standing. Prevent a hit or bring healing.";
    default: return null;
  }
}

/** Derive the picker label from the same draft skills as Loadout. Avoid
 * claiming a specific pet skill before the server freezes its archetype. */
export function squadChoiceEffect(unit: UnitDef, growth?: GrowthSnapshot | null, confirmedPetRole?: import("../data/tacticalPetArchetypes").TacticalPetArchetype): string | null {
  if (unit.defId.startsWith("pet:")) {
    const skill=confirmedPetRole && unit.skillIds.map(getSkill).find(s=>s.slot==="A2");
    return skill ? `${confirmedPetRole==="feral"?"BRACE · guards PET":confirmedPetRole==="mystic"?"DAMPEN · weakens attacks":"HAMSTRING · delays threats"} · ${skill.maxRange} cell${skill.maxRange===1?"":"s"}` : `Moves ${unit.move} cells`;
  }
  const skills = unit.skillIds.map(id => resolveGrowthSkill(getSkill(id), growthHero(growth, unit.defId)));
  if (unit.defId === "ally-02") {
    const pressure = skills.find(skill => skill.effects.some(e => e.kind === "status" && e.status === "ATK_DOWN" && e.on === "hits"));
    const attack = pressure ?? skills.find(skill => skill.effects.some(e => e.kind === "damage") && skill.maxRange > 1);
    return attack ? `${pressure ? "Weakens attacks" : "Ranged attack"} · ${attack.maxRange} cells` : null;
  }
  if (unit.defId === "ally-03") {
    const mend = skills.find(skill => skill.effects.some(e => e.kind === "heal"));
    return mend ? mend.targetType === "ALLY_AOE"
      ? `Heals nearby allies · radius ${mend.radius}`
      : `Heals an ally · ${mend.maxRange} cells` : null;
  }
  return null;
}

/** Mirror the public capabilities of the accepting server for a new
 * authoritative Relay Hold draft. Owned but disabled effects stay owned;
 * they are not advertised as usable in a new battle. Accepted snapshots
 * never pass through this projection. */
export function relayHoldDraftGrowth(growth: GrowthSnapshot | null | undefined, capabilities: {
  packLinkCostV1?: 1; bloodScentCostV1?: 1; lungeDoctrineAvailable?: boolean;
  signalAtlasV3?: unknown; operationAuthority?: {version:1;missionIds:string[]};
} | null | undefined, missionId = "field-relay-hold"): GrowthSnapshot | null | undefined {
  if (!growth) return growth;
  const authoritative=capabilities?.operationAuthority?.missionIds.includes(missionId)===true;
  const atlas=authoritative && Boolean(capabilities?.signalAtlasV3) && growth.version===3 && growth.heroes.some(h=>h.atlasNodes?.length);
  return {...growth,version:atlas?3:growth.version===1?1:2,heroes:growth.heroes.map(h=>{
    const {packLink,bloodScent,lungeDoctrine,atlasNodes,...base}=h;
    return {...base,
      ...(authoritative && capabilities?.packLinkCostV1===1 && packLink?{packLink}:{}),
      ...(authoritative && capabilities?.bloodScentCostV1===1 && bloodScent?{bloodScent}:{}),
      ...(capabilities?.lungeDoctrineAvailable && lungeDoctrine?{lungeDoctrine}:{}),
      ...(atlas && atlasNodes?{atlasNodes}:{})};
  })};
}
/** Existing Relay Hold briefing, never a new progression layer. Explain only
 * the resolved selected loadout (including an accepted frozen snapshot).
 * One tactical use, chosen by the strongest directly relevant owned effect. */
export function relayHoldApplication(unit: UnitDef, growth?: GrowthSnapshot | null, hasIntent = false): string | null {
  const hero = growthHero(growth, unit.defId);
  const skills = unit.skillIds.map(id => resolveGrowthSkill(getSkill(id), hero));
  const byId = (id: string) => skills.find(s=>canonicalGrowthSkillId(s.id)===id);
  const nodes = hero?.atlasNodes ?? [];
  if (unit.defId === "alpha") {
    if (hero?.packLink && byId("alpha-howl")) return "PACK LINK: keep a teammate within 1 cell when using HOWL. Once per battle, that ally gains at least 25% GUARD for one personal turn.";
    if (hero?.bloodScent && byId("alpha-rend") && byId("alpha-strike")) return "BLOOD SCENT: while REND is cooling down, STRIKE a target that is already bleeding to shorten that cooldown once.";
    if (nodes.includes("atlas:vanguard:synergy") && byId("alpha-strike")) return "OPENING MARK: follow REND with STRIKE while the target is bleeding to apply DEF DOWN. Pressure that threat before it contests the relay.";
    if (nodes.includes("atlas:howlkeeper:synergy") && byId("alpha-howl")) return "HOWL also restores 6 HP to affected allies. Stay within its radius when the pack is under pressure.";
  }
  if (unit.defId === "ally-02") {
    const lunge = byId("u02-burst"), pressure = byId("u02-suppress");
    if (hero?.lungeDoctrine && lunge?.name === "WIDE LUNGE") return lunge.targetType === "ENEMY_AOE"
      ? "WIDE LUNGE: close to a clustered pair of threats, then hit adjacent hostiles together."
      : "WIDE LUNGE: target a nearby hostile to hit others within radius 1. Prefer clustered threats to one isolated enemy.";
    if (pressure && hero?.discipline === "disruptor" && hasIntent) return "DISRUPTOR: use PRESSURE against an announced interruptible enemy intent. Keep within its resolved range instead of chasing raw damage.";
    if (nodes.includes("atlas:pursuer:synergy") && byId("u02-shot")) return "PURSUER: THRUST a bleeding enemy for additional damage; coordinate with ALPHA's REND.";
  }
  if (unit.defId === "ally-03") {
    const mend=byId("u03-mend"),pack=byId("u03-pack");
    if (mend && nodes.includes("atlas:medic:capstone") && mend.effects.some(e=>e.status==="GUARD"))
      return "MEDIC: MEND grants healed allies GUARD. Time the rescue before the next hit, rather than after the holder falls.";
    if (pack && pack.effects.some(e=>e.status==="GUARD" && e.on==="aoe_allies"))
      return "PACK SUPPORT: keep the holder within its resolved radius. Use GUARD before a threatened round change.";
  }
  return null;
}

/** Existing Survival support condition, resolved kit only. No new bonus. */
export function survivalApplication(unit: UnitDef, growth?: GrowthSnapshot | null,
  hasIntent = false, disrupted = false): string | null {
  const hero=growthHero(growth,unit.defId);
  const skills=unit.skillIds.map(id=>resolveGrowthSkill(getSkill(id),hero));
  const support=skills.find(s=>canonicalGrowthSkillId(s.id)==="u03-pack");
  if(unit.defId==="ally-03" && disrupted && support?.ignoreDisruption){
    const heal=support.effects.some(e=>e.kind==="heal");
    return "SILENT SHELTER: PACK SUPPORT ignores this mission’s extra cooldown. "+(heal
      ? "This equipped build also has healing; MEND still gets the support penalty."
      : "This equipped support has no healing; MEND still gets the support penalty.");
  }
  const mend=skills.find(s=>canonicalGrowthSkillId(s.id)==="u03-mend");
  if(unit.defId==="ally-03" && disrupted && unit.combatMastery?.selected==="A" && mend)
    return `STEADY HAND: your resolved MEND cooldown is ${mend.cooldownMax} before this mission’s extra support turn. Plan the next rescue before committing to an attack.`;
  const pet=skills.find(s=>s.slot==="A2");
  if(unit.defId.startsWith("pet:") && pet?.id.startsWith("pet-brace")) return "BRACE: guards your own PET after a bite. Choose it when the PET is threatened; every squad member must survive.";
  if(unit.defId.startsWith("pet:") && pet?.id.startsWith("pet-dampen")) return "DAMPEN: weakens the attacked enemy, including one targeting a teammate. It does not cancel its announced attack.";
  if(unit.defId.startsWith("pet:") && pet?.id.startsWith("pet-hamstring")) return "HAMSTRING: slows a threat’s initiative. Use the gained time to reposition or protect the threatened teammate.";
  if(unit.defId==="ally-02" && hero?.discipline==="disruptor" && hasIntent)
    return "DISRUPTOR: PRESSURE can cancel interruptible announced threats. Protect the weakest teammate before committing to damage.";
  return null;
}

export function recordFieldcraft(current: S3CombatProof | null, events: readonly BattleEvent[]): S3CombatProof | null {
  if (!current) return current;
  const observed = events.flatMap(e => e.buildEvidence ? [e.buildEvidence] : []);
  if (!observed.length) return current;
  return { ...current, fieldcraft: [...new Set([...(current.fieldcraft || []), ...observed])].slice(-24) };
}
export function fieldcraftResults(proof: S3CombatProof | null, runId: string | null, missionId: string | null): readonly string[] {
  return proof && proof.runId === runId && proof.missionId === missionId ? (proof.fieldcraft || []).slice(-3) : [];
}
