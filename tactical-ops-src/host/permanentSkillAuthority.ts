import {request} from "./foundationProgression";
import {parsePermanentProjection,type PermanentProjection,type PermanentAction,type PermanentChoice} from "../data/permanentSkillSpecializations";
const route="/webapp/tactical-foundation/growth/skill-specialization";
export async function loadPermanentSkillProjection():Promise<PermanentProjection>{
 const response=await request(route,{action:"state"});
 return parsePermanentProjection(response.skillSpecializationsV1)
}
export async function savePermanentSkillChoice(action:PermanentAction,unitId:string,skillId:PermanentChoice,expectedRevision:number,requestId:string){
 const response=await request(route,{action,unitId,skillId,expectedRevision,requestId});
 const projection=parsePermanentProjection(response.skillSpecializationsV1);
 if(response.idempotent===true||response.receiptRevision!==expectedRevision+1||projection.revision!==response.receiptRevision)throw Error("permanent_skill_receipt_unconfirmed");
 return projection
}
