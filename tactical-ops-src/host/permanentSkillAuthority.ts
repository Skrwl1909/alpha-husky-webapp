import {request} from "./foundationProgression";
import {parsePermanentProjection,type PermanentProjection,type PermanentAction,type PermanentChoice,type PermanentProtocol} from "../data/permanentSkillSpecializations";
import type {SkillSlot} from "../combat/types";
const route="/webapp/tactical-foundation/growth/skill-specialization";
export async function loadPermanentSkillProjection(protocol:PermanentProtocol=1):Promise<PermanentProjection>{
 const response=await request(route,{action:"state",...(protocol===2?{skillSpecializationsVersion:2}:{})});
 const projection=parsePermanentProjection(response.skillSpecializationsV1);if(projection.version!==(protocol||1))throw Error("permanent_skill_protocol_mismatch");return projection
}
export async function savePermanentSkillChoice(action:PermanentAction,unitId:string,skillId:PermanentChoice,expectedRevision:number,requestId:string,protocol:PermanentProtocol=1,slot?:SkillSlot){
 const response=await request(route,{action,unitId,skillId,expectedRevision,requestId,...(protocol===2?{skillSpecializationsVersion:2,...(slot?{slot}:{})}:{})});
 const projection=parsePermanentProjection(response.skillSpecializationsV1);
 if(projection.version!==(protocol||1)||response.idempotent===true||response.receiptRevision!==expectedRevision+1||projection.revision!==response.receiptRevision)throw Error("permanent_skill_receipt_unconfirmed");
 return projection
}
