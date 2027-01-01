import type { SkillDef } from "./types";
export type RTThrustPolicy = "baseline" | "diamond";
/** Keep baseline close range and straight-line rank/discipline reach. Taper
 * the extended reach diagonally. Only the explicit experimental RT map opts in. */
export function rtThrustSkill(skill:SkillDef, policy:RTThrustPolicy="baseline"):SkillDef {
 return policy!=="baseline" && skill.id==="u02-shot" && skill.maxRange>3
  ? {...skill,rtThrustReach:policy} : skill;
}
