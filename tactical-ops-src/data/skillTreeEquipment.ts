import type { HeroId } from "./playerGrowth";
import type { FoundationProgressionState } from "../host/foundationProgression";
import type { PersonalDefense } from "../host/realtimePersonalLoadout";

export type TreeEquipmentChoice="rend"|"reach-rend"|"A"|"B";
export function treeEquipmentEnabled():boolean {
 return typeof window!=="undefined"&&(window as Window&{__AH_SKILL_TREE_EQUIPMENT_V1__?:boolean}).__AH_SKILL_TREE_EQUIPMENT_V1__!==false;
}
export const TREE_EQUIPMENT_BRANCHES={
 alpha:{label:"REND · FIELD VARIANTS",unlock:"Complete 2 Field Contracts",options:[
  {id:"rend",title:"REND",copy:"Base: reach 1 · 145% direct hit · Bleed."},
  {id:"reach-rend",title:"REACH REND",copy:"Base: reach 2 · 105% direct hit · Same Bleed."}
 ]},
 "ally-02":{label:"CNC · ROLE KIT",unlock:"Clear Broken Signal",options:[
  {id:"A",title:"VANGUARD",copy:"Base: close Lunge · 155% hit · 50% speed boost · Move 3."},
  {id:"B",title:"DISRUPTOR",copy:"Base: Pressure reach 3 · ATK −30% & speed −40% · no direct damage."}
 ]},
 "ally-03":{label:"SHADOW · ROLE KIT",unlock:"Clear Broken Signal",options:[
  {id:"A",title:"RESTORER",copy:"Base: MEND heals self and nearby allies, radius 1 instead of single reach 3."},
  {id:"B",title:"WARDEN",copy:"Base: Pack Support grants 50% GUARD, radius 2 · no group heal."}
 ]}
} as const;
export function treeEquipmentSelection(state:FoundationProgressionState|null|undefined,hero:HeroId):TreeEquipmentChoice|null {
 return hero==="alpha"?state?.fieldOps?.fieldContracts?.selection??null:
  hero==="ally-02"?state?.kodaSidegrade??null:state?.shadowSidegrade??null;
}
export function treeEquipmentUnlocked(state:FoundationProgressionState|null|undefined,hero:HeroId):boolean {
 if(!state?.completed)return false;
 if(hero==="alpha"){
  const c=state.fieldOps?.fieldContracts;
  return !!c?.enabled&&c.sidegrade==="reach-rend"&&c.completed.length>=2&&!!state.fieldOps?.board&&state.fieldOps.board.nextRotationAt*1000>Date.now();
 }
 return state.operations?.["broken-signal"]?.status==="cleared";
}
export function treeEquipmentLegalChoice(hero:HeroId,choice:unknown):choice is TreeEquipmentChoice {
 return TREE_EQUIPMENT_BRANCHES[hero]?.options.some(row=>row.id===choice)===true;
}
/** Confirm the actual executable skill kit, not a UI string. A saved choice
 * must appear in the same-revision read-only personal projection. Preserve
 * mastery-wrapped IDs and independent growth choices. */
export function projectedTreeEquipment(roster:PersonalDefense,hero:HeroId,choice:TreeEquipmentChoice|null):boolean {
 const unit=roster.available.find(u=>u.id===hero);
 if(!unit)return false;
 const ids=new Set(unit.skillIds.map(id=>id.split(":mastery:")[0]));
 if(hero==="alpha")return choice==="reach-rend"?ids.has("alpha-reach-rend"):ids.has("alpha-rend");
 if(hero==="ally-02")return choice==="A"?ids.has("u02-lunge-vanguard")&&ids.has("u02-suppress"):
  choice==="B"?ids.has("u02-burst")&&ids.has("u02-pressure-disruptor"):ids.has("u02-burst")&&ids.has("u02-suppress");
 return choice==="A"?ids.has("u03-mend-restorer")&&ids.has("u03-pack"):
  choice==="B"?ids.has("u03-mend")&&ids.has("u03-pack-warden"):ids.has("u03-mend")&&ids.has("u03-pack");
}
