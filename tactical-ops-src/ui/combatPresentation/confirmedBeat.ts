import type { BattleEvent, Cell } from "../../combat/types";
import { canonicalGrowthSkillId } from "../../data/playerGrowth";

export type BeatKind = "frost" | "steel" | "precision" | "claw" | "machine" | "kinetic" | "mend" | "guard" | "slow" | "pressure" | "bleed" | "rally";
export type ConfirmedBeat = {kind: BeatKind; grade: "normal" | "decisive"; from?: Cell};
// Keys are executable skill families, not atlas IDs, missions, unit IDs, or skins.
const direct: Readonly<Record<string, BeatKind>> = {
  "alpha-strike":"frost", "alpha-rend":"steel", "alpha-frostfang-sweep-training-v1":"frost", "alpha-snare-rend-training-v1":"steel", "cnc-piercing-advance-v1":"precision","cnc-piercing-advance-training-v1":"precision","u02-shot":"precision", "u02-burst":"precision",
  "alpha-frostfang-sweep-v1":"frost", "alpha-snare-rend-v1":"steel",
  "u02-suppress":"precision", "u03-tap":"kinetic",
  "pet-bite":"claw", "pet-hamstring":"claw", "pet-brace":"claw", "pet-dampen":"claw",
  "hound-pulse":"machine", "hound-aim":"machine", "hound-interference":"machine",
  "hostile-strike":"machine", "hostile-maul":"machine",
  "leader-strike":"kinetic", "leader-crush":"kinetic", "leader-intimidate":"kinetic",
};
const positive = (amount: unknown) => typeof amount === "number" && Number.isFinite(amount) && amount > 0;

/** Pure adapter on an already-accepted presentation event. No predictions, no
 * gameplay mutation, no guessed criticals or misses, no inferred recipients. */
export function confirmedBeat(event: BattleEvent, context: {
  hasHowl?:boolean; skillId?:string; hostile?:boolean; bleed?:boolean; from?:Cell; defeat?:boolean;
}): ConfirmedBeat | undefined {
  if(context.hasHowl || !event.unitId) return;
  if(event.type==="damage" && positive(event.amount)) {
    const skill = context.skillId ? canonicalGrowthSkillId(context.skillId) : "";
    const kind=context.bleed ? "bleed" : Object.hasOwn(direct,skill) ? direct[skill] : context.hostile ? "machine" : "kinetic";
    return {kind,grade:context.defeat?"decisive":"normal",...(context.from?{from:{c:context.from.c,r:context.from.r}}:{})};
  }
  if(event.type==="heal" && positive(event.amount)) return {kind:"mend",grade:"normal"};
  if(event.type!=="status") return;
  if(event.guardianReaction==="prepared"||event.guardianReaction==="consumed"&&positive(event.amount))return {kind:"guard",grade:"normal"};
  switch(event.text?.trim().toUpperCase()) {
    case "GUARD":case "DEF UP":case "PACK LINK · GUARD":return {kind:"guard",grade:"normal"};
    case "BLEED":return {kind:"bleed",grade:"normal"};
    case "ATK UP":case "SPD UP":return {kind:"rally",grade:"normal"};
    case "SPD DOWN":return {kind:"slow",grade:"normal"};
    case "ATK DOWN":case "DEF DOWN":return {kind:"pressure",grade:"normal"};
  }
}
