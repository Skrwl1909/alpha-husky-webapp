/** Read-only projection of supplemental server-confirmed Advanced Field quality.
 * This does not grant ranks, Service Honors, titles, cosmetic items or proof. */
const roles = {alpha:["recover","linked_attack"],cnc:["interrupt","linked_attack"],
 shadow:["protected_hold","effective_rescue","effective_restore"],
 feral:["guardian_consumed","intercepted_threat"],mystic:["linked_exposure","cascade_pressure"],trickster:[]} as const;
export type QualityRole=keyof typeof roles;
export type QualityEvidence={role:QualityRole;week:number;proofCount:number;qualifiedWeeks:number;synergyWeeks:number;qualified:boolean;synergy:boolean;types:string[];families:string[]};
export type QualityCareer={version:1;members:Record<string,QualityEvidence>};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const natural=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const member=(key:string,role:QualityRole)=>key==="alpha@alpha"&&role==="alpha"||key==="ally-02@cnc"&&role==="cnc"||key==="ally-03@shadow"&&role==="shadow"||["feral","mystic","trickster"].includes(role)&&new RegExp("^pet:[A-Za-z0-9_-]{1,80}@"+role+"$").test(key);
export function parseQualityCareer(v:unknown):QualityCareer|undefined{
 if(!record(v)||v.version!==1||!record(v.members)||Object.keys(v.members).length>128)return undefined;
 const members:Record<string,QualityEvidence>={};
 for(const [key,row] of Object.entries(v.members)){
  if(!record(row)||typeof row.role!=="string"||!Object.hasOwn(roles,row.role))return undefined;
  const role=row.role as QualityRole;
  if(!member(key,role)||!natural(row.week)||!natural(row.proofCount)||row.proofCount>7||!natural(row.qualifiedWeeks)||!natural(row.synergyWeeks)||row.synergyWeeks>row.qualifiedWeeks||typeof row.qualified!=="boolean"||typeof row.synergy!=="boolean"||typeof row.linked!=="boolean")return undefined;
  if(!Array.isArray(row.types)||!row.types.every(t=>(roles[role] as readonly string[]).includes(t))||new Set(row.types).size!==row.types.length||!Array.isArray(row.families)||!row.families.every(t=>["RECOVER","HOLD","SURVIVE","INTERCEPT"].includes(t))||new Set(row.families).size!==row.families.length)return undefined;
  if(row.qualified&&(row.proofCount<3||row.types.length<2||row.families.length<2||row.qualifiedWeeks<1)||row.synergy&&(!row.qualified||!row.linked||row.synergyWeeks<1))return undefined;
  members[key]={role,week:row.week,proofCount:row.proofCount,qualifiedWeeks:row.qualifiedWeeks,synergyWeeks:row.synergyWeeks,qualified:row.qualified,synergy:row.synergy,types:row.types,families:row.families};
 }
 return {version:1,members};
}
export function memberQuality(career:QualityCareer|undefined,id:string,petRole?:string):QualityEvidence|undefined{
 const role=id==="alpha"?"alpha":id==="ally-02"?"cnc":id==="ally-03"?"shadow":id.startsWith("pet:")?petRole:undefined;
 if(!role||!Object.hasOwn(roles,role)||!member(id+"@"+role,role as QualityRole))return undefined;
 return career?.members[id+"@"+role];
}
