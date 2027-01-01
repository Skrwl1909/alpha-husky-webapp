import {memberQuality,type QualityEvidence} from "../data/qualityCareerEvidence";
/** Isolated P8 preview projector. NOT a writer or admission authority.
 * The six steps organize existing confirmed career fields; a missing field is
 * "unconfirmed", never inferred from a player's screenshot, skills or local run.
 */
import type {FoundationProgressionState} from "../host/foundationProgression";
import {masteryJourney} from "./masteryPresentation";
import {masteryDef} from "../data/packMastery";
import {frameworkUnlocked,frameworkDistinction,FIELD_RECOGNITION} from "../data/fieldMastery";
import {veteranComplete,VETERAN_TARGET,OBJECTIVE_FAMILIES} from "../data/veteran";

export type CareerStepState="earned"|"current"|"later"|"unconfirmed";
export type CareerStep={id:string;title:string;value:string;detail:string;state:CareerStepState};
export type CareerEvolutionView={unitId:string;title:string;steps:CareerStep[];next:string;scope:string;honors:string|null;quality?:QualityEvidence};
const rankText=(v:number|undefined)=>v==null?"Unconfirmed":`Rank ${v}`;
const step=(id:string,title:string,value:string,detail:string,state:CareerStepState):CareerStep=>({id,title,value,detail,state});
const stage=(done:boolean,known:boolean,previous:boolean):CareerStepState=>done?"earned":!previous?"later":!known?"unconfirmed":"current";
const found=(r:Record<string,unknown>|undefined,id:string)=>!!r&&Object.hasOwn(r,id);
const fmt=(n?:number)=>n==null?"Unconfirmed":String(n);
const serviceValue=(v:number|undefined)=>v===undefined?"Unconfirmed":`${v} rotation${v===1?"":"s"}`;

export function projectCareer(p:FoundationProgressionState,unitId:string):CareerEvolutionView|null{
 const f=p.fieldOps;
 if(unitId==="alpha"){
  const commander=f?.commander,rank=commander?.rank, veteran=f?.veteranCareer,fr=f?.commanderFramework;
  const certified=!!commander?.certificationComplete&&rank!=null&&rank>=3;
  const veteranDone=rank===4&&veteranComplete(veteran,true);
  // No Alpha companion counters. Existing Alpha field mastery path and service
  // counts remain distinct from companion records and aren't fabricated.
  const fieldProof=!!f?.masteryPath?.accomplishment;
  const unlocked=frameworkUnlocked(fr),dist=frameworkDistinction(fr);
  const steps=[
   step("foundation","Foundation",rankText(rank),"Reach Commander Rank 3 and unlock Advanced operations.",stage(certified,!!commander,true)),
   step("veteran","Veteran",veteran?`${veteran.credits}/${VETERAN_TARGET}`:"Unconfirmed","Four unique operations across three objective families; one credit per eligible rotation.",stage(veteranDone,!!veteran,certified)),
   step("field","Field Specialist",fieldProof?"Relay mastery recorded":"Not confirmed","Existing Relay Mastery is a separate account accomplishment; no invented Alpha 6/6 breadth.",stage(fieldProof,!!f?.masteryPath,veteranDone)),
   step("expert","Elite",dist==="EXPERT"||dist==="MASTER"?"Expert recorded":fr?`${fr.proofs.length}/6 proofs`:"Not recorded","Directed Signal: two complementary proofs unlock; four across two families distinguish Expert.",stage(dist==="EXPERT"||dist==="MASTER",!!fr,veteranDone)),
   step("master","Ascendant",dist==="MASTER"?"Master · recorded":fr?`${fr.proofs.length}/6 proofs`:"Unconfirmed","Six proofs across three objective families.",stage(dist==="MASTER",!!fr,dist==="EXPERT")),
   step("legacy","Pack Legend",f?.careerRecord?`${f.careerRecord.frontsSecured} fronts secured`:"Not recorded","Future title · not granted. Existing account service record only; no Alpha-specific rotations inferred.","later")
  ];
  return{unitId,title:"Alpha · Commander",steps,next:unlocked?"Build further recognized proofs":"Follow the server-confirmed Commander objective",scope:"Six-stage concept · Commander evidence, not companion Mastery",honors:dist,quality:memberQuality(f?.qualityCareerV1,unitId)};
 }
 if(!masteryDef(unitId))return null;
 const petRole=unitId.startsWith("pet:")&&unitId===`pet:${p.equippedPet?.id}`?p.equippedPet?.frameworkRole:undefined;
 const m=masteryJourney(p.packMastery,unitId,petRole)!;
 const has=found(p.packMastery,unitId),foundationDone=has&&m.record.progress===8,veteranDone=has&&m.record.stage===4&&veteranComplete(m.record.veteran);
 const fieldDone=veteranDone&&m.breadth===6&&m.careerUnlocked;
 const fr=m.repertoire,dist=m.distinction;
 const roleKnown=m.kind!=="PET"||!!petRole;
 const serviceKnown=!!m.career;
 const steps=[
  step("foundation","Foundation",has?`${m.record.progress}/8`:"Unconfirmed",`Reach 3 for ${m.definition.trained.name}; 8 opens choice A/B.`,stage(foundationDone,has,true)),
  step("veteran","Veteran",m.record.veteran?`${m.record.veteran.credits}/12`:"Unconfirmed",`${m.kind==="SHADOW"?"HOLD + SURVIVE":"RECOVER + INTERCEPT"}; two role objective families; one eligible rotation credit.`,stage(veteranDone,!!m.record.veteran,foundationDone)),
  step("field","Field Specialist",m.career?`${m.breadth}/6 ops · ${m.cross.size}/2 families`:"Unconfirmed","Win across both cross-training families to open the Field sidegrade; six distinct Advanced operations establish breadth.",stage(fieldDone,!!m.career,veteranDone)),
  step("expert","Elite",dist==="EXPERT"||dist==="MASTER"?"Expert recorded":fr?`${fr.proofs.length}/6 proofs`:(roleKnown&&fieldDone?"Awaiting proof record":"Not recorded"),`${roleKnown?m.frameworkName:"Pet role unconfirmed"}: two different proof types in different missions open the existing option; four proofs across two families grant Expert.`,stage(dist==="EXPERT"||dist==="MASTER",!!fr,fieldDone)),
  step("master","Ascendant",dist==="MASTER"?"Master · recorded":fr?`${fr.proofs.length}/6 proofs`:"Unconfirmed","Six proofs across three objective families; no automatic combat power.",stage(dist==="MASTER",!!fr,dist==="EXPERT")),
  step("legacy","Pack Legend",serviceValue(serviceKnown?m.service:undefined),"Future title · not granted. Existing Service Honors at 24, 72, 144 and 288 eligible rotations.","later"),
 ];
 const next=m.record.stage<3?m.milestoneTitle:m.record.stage<4?"Earn Veteran credit":!m.careerUnlocked?"Win missing cross-training family":m.breadth<6?"Complete a distinct eligible Advanced operation":roleKnown&&!m.proofUnlocked?`Earn complementary proofs for ${m.frameworkName}`:roleKnown&&dist!=="MASTER"?"Record the next complementary career proof":"Continue eligible service";
 const honor=serviceKnown?FIELD_RECOGNITION.filter(n=>n<=m.service).at(-1):undefined;
 return{unitId,title:m.kind==="PET"?(p.equippedPet?.name??"Pet")+(petRole?` · ${petRole}`:" · Role unconfirmed"):m.kind,steps,next:has?next:"Refresh confirmed progression",scope:"Six-stage concept · underlying existing earned evidence only",honors:honor?`${honor} service rotations`:null,quality:memberQuality(f?.qualityCareerV1,unitId,petRole)};
}
