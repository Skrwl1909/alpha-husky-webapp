import {parseFrozenPermanentSkills,parsePermanentProjection,withPermanentSpecializations,hasWave2Selections} from "../data/permanentSkillSpecializations";
/** Versioned authenticated read-only loadout for session-local practice.
 * Never derive combat power from the DOM, stale progression or an accepted mission.
 */
import {request,FoundationProgressionError} from "./foundationProgression";
import {parseCombatProfileV2} from "../combat/combatProfile";
import {applyRunCombatProfile,parseCombatProfileV3} from "../combat/combatProfileV3";
import {parseFrozenPower,workerProfile} from "../combat/frozenPowerWorker";
import {validateGrowthSnapshot} from "../data/playerGrowth";
import {parsePackMastery} from "../data/packMastery";
import {withTeammateSidegrades} from "../data/shadowSidegrade";
import {withTacticalPetArchetype,parseTacticalPetArchetype} from "../data/tacticalPetArchetypes";
import {withFieldRend} from "../data/fieldContracts";
import {tacticalPetDef} from "../data/companion";
import {UNIT_DEFS,type SpawnSpec} from "../data/units";
import {rtCombatUnit} from "../combat/realtimeDefense";
import type {CombatUnit} from "../combat/types";
import type {PlayerIdentity} from "./identity";
import {captureOwnVisualScope,rememberAcceptedOwnVisual} from "./identityArt";

export type PersonalDefense={available:CombatUnit[];identity:PlayerIdentity;petRole:string|null;alphaLevel:number;gearSummary:string;accountRevision:number;specializationsPaused?:true};
export function personalDefenseEnabled(){return typeof window==="undefined"||(window as Window&{__AH_REALTIME_PERSONAL_DEFENSE_V1__?:boolean}).__AH_REALTIME_PERSONAL_DEFENSE_V1__!==false;}
const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=="object"||Array.isArray(v))throw Error("invalid_personal_loadout");return v as Record<string,unknown>};
const choice=(v:unknown)=>{if(v===null||v===undefined)return null;if(v==="A"||v==="B")return v;throw Error("invalid_personal_sidegrade");};
const text=(v:unknown,max=128)=>{if(typeof v!=="string"||v.length>max)throw Error("invalid_personal_identity");return v};
const art=(v:unknown)=>{const t=text(v,2048);if(t&&!t.startsWith("https://")&&(!t.startsWith("/")||t.startsWith("//")))throw Error("invalid_personal_art");return t};
export function parsePersonalDefense(raw:unknown,baseIdentity:PlayerIdentity):PersonalDefense{
 const x=obj(raw);
 if(x.version!==1||x.mode!=="practice-only"||!Array.isArray(x.squadIds))throw Error("invalid_personal_loadout");
 const v2=parseCombatProfileV2(x.combatProfileV2),v3=parseCombatProfileV3(x.combatProfileV3);
 if(!v2||!v3||v2.pet?.id!==v3.pet?.id)throw Error("invalid_personal_profile");
 const ids=["alpha","ally-02","ally-03",...(v2.pet?["pet:"+v2.pet.id]:[])];
 if(JSON.stringify(x.squadIds)!==JSON.stringify(ids)||new Set(ids).size!==ids.length||
     (v2.pet&&!/^[^\s]{1,128}$/.test(v2.pet.id)))throw Error("invalid_personal_roster");
 const power=parseFrozenPower(x.power,v3),growth=validateGrowthSnapshot(x.playerGrowth);
 const specializationWire=x.skillSpecializationsV1;
 const pending=specializationWire&&typeof specializationWire==="object"&&(specializationWire as Record<string,unknown>).effective===false
   ?parsePermanentProjection(specializationWire):undefined;
 const specialization=pending?undefined:parseFrozenPermanentSkills(specializationWire);
 if((pending??specialization)&&((pending??specialization)!.revision!==growth.revision))throw Error("permanent_skill_snapshot_revision_mismatch");
 const pack=parsePackMastery(x.packMastery),role=parseTacticalPetArchetype(x.petRole);
 if((v2.pet&&!role)||(!v2.pet&&x.petRole!==null))throw Error("invalid_personal_pet_role");
 const player=obj(x.playerIdentity),skinKey=text(player.skinKey),name=text(player.displayName).trim();
 if(!skinKey||!name)throw Error("invalid_personal_identity");
 // Identity is authoritative for this snapshot. Discard possibly stale host weapon
 // or cosmetic fields rather than accidentally stamp a different account's visuals.
 const identity:PlayerIdentity={...baseIdentity,unitName:name.toUpperCase(),nickname:name,
  skinKey:skinKey==="default"?"":skinKey,equippedBattleSkinKey:skinKey,skinName:text(player.skinName),skinUrl:art(player.portraitUrl),
  portraitUrl:art(player.portraitUrl)||UNIT_DEFS.alpha.portrait||"",spriteUrl:art(player.spriteUrl)||UNIT_DEFS.alpha.sprite,
  attackSpriteUrl:art(player.attackSpriteUrl)||UNIT_DEFS.alpha.attackSprite||"",source:skinKey==="default"?"equipped":"skin",live:true,
  weapon:null,armor:null,weaponClass:"melee",weaponLabel:"",armorLabel:"",summary:"",
  cosmetic:{skinUrl:"",frameKey:"",frameUrl:"",glowUrl:"",sweepUrl:"",fit:{scale:1,offsetX:0,offsetY:0},confirmed:false}};
 // The exact accepted local assets for these canonical species avoid a CDN
 // round trip. Others retain their server-supplied canonical HTTPS art.
 const petMatch=v2.pet?.img.match(/^https:\/\/res\.cloudinary\.com\/dnjwvxinh\/image\/upload\/(?:[^/]+\/)*pets\/(defaultpup|default_alpha|husky_alpha|icywolf_alpha|rustfang)\.(?:webp|png)$/);
 const petArt=petMatch?"/images/pet_progression/v1/"+petMatch[1]+".webp":v2.pet?.img;
 const spawns:SpawnSpec[]=ids.map((id,i)=>({id,defId:id,c:i,r:0,...(id.startsWith("pet:")&&v2.pet?{unitDef:tacticalPetDef({...v2.pet,img:petArt!})}:{})}));
 const rend=x.fieldRend;
 if(rend!=="rend"&&rend!=="reach-rend")throw Error("invalid_personal_field_rend");
 const commander=x.commanderOption;
 if(commander!==null&&commander!==undefined&&commander!=="directed-signal-v1")throw Error("invalid_personal_commander_option");
 const roster=applyRunCombatProfile(withPermanentSpecializations(withTeammateSidegrades(withFieldRend(withTacticalPetArchetype(spawns,role),rend),{
  packMastery:pack,kodaSidegrade:choice(x.kodaSidegrade),shadowSidegrade:choice(x.shadowSidegrade),...(commander==="directed-signal-v1"?{acceptedCommanderOption:commander}:{})
 }),specialization,role),workerProfile(v3,power),v2);
 const available=roster.map(s=>{
  const def=s.unitDef||UNIT_DEFS[s.defId],u=rtCombatUnit(s.id,def,{c:0,r:0},undefined,growth);
  return s.id==="alpha"?{...u,name:identity.unitName,portrait:identity.portraitUrl,sprite:identity.spriteUrl,attackSprite:identity.attackSpriteUrl,identitySource:identity.source}:u;
 });
 const gearNames={strength:"STR",agility:"AGI",defense:"DEF",vitality:"VIT",intelligence:"INT",luck:"LCK"};
 const gearSummary=Object.entries(v2.alpha.gear).filter(([,n])=>n!==0).map(([k,n])=>(n>0?"+":"")+n+" "+gearNames[k as keyof typeof gearNames]).join(" · ");
 return{available,identity,petRole:role??null,alphaLevel:v2.alpha.level,gearSummary,accountRevision:growth.revision,...(pending?.version===2&&hasWave2Selections(pending)?{specializationsPaused:true as const}:{})};
}
/** Show only known reason codes. Never expose a response body, account ID,
 * equipment values, server message or stack in a player-facing diagnostic. */
export function personalDefenseFailureCode(error:unknown):string {
 const code=error instanceof FoundationProgressionError?error.code:
  error instanceof Error?error.message:"";
 switch(code){
  case "specialization_wave2_paused":
  case "mission_run_active":case "growth_run_active":case "mastery_run_active":
  case "mission_locked":case "tactical_settlement_pending":case "strict_v2_unavailable":
  case "pet_unavailable":case "personal_defense_unavailable":case "progression_unavailable":
  case "unauthorized":case "http_401":case "http_403":case "http_404":case "http_409":
  case "http_500":case "http_502":case "http_503":case "http_504":case "invalid_request":
  case "internal_error":case "progression_request_failed":case "invalid_progression_response":
  case "progression_state_malformed":case "invalid_personal_loadout":case "invalid_personal_profile":
  case "invalid_personal_roster":case "invalid_personal_pet_role":case "invalid_personal_identity":
  case "invalid_personal_art":case "invalid_personal_field_rend":case "invalid_personal_commander_option":
  case "invalid_personal_sidegrade":case "invalid_combat_profile_v2":case "invalid_combat_profile_v3":
  case "invalid_frozen_power":case "invalid_power_initiative":case "combat_profile_version_mismatch":
  case "combat_pet_mismatch":case "combat_squad_mismatch":case "invalid_growth_snapshot":
  case "invalid_growth_hero":case "invalid_growth_discipline":case "invalid_growth_ranks":
  case "invalid_growth_respec":case "invalid_growth_rank":case "invalid_pack_link":
  case "invalid_blood_scent":case "invalid_lunge_doctrine":case "invalid_atlas_nodes":
   return code;
  default:return "projection_error";
 }
}
export function personalDefenseErrorMessage(error:unknown):string {
 const code=personalDefenseFailureCode(error);
 const reason=code==="specialization_wave2_paused"?"Wave II is paused. Restore Base in the selected slot before starting a personal defense.":code==="mission_run_active"||code==="growth_run_active"||code==="mastery_run_active"?
  "Finish or resolve your active operation first.":
  code==="tactical_settlement_pending"?"Finish the pending operation settlement first.":
  code==="mission_locked"?"Complete Foundation to access your account loadout.":
  code==="pet_unavailable"?"The equipped companion could not be confirmed by the server.":
  ["unauthorized","http_401","http_403"].includes(code)?"Reopen the app to restore your account session.":
  code==="strict_v2_unavailable"?"The server cannot confirm your saved account right now.":
  "Refresh to retry.";
 return "Confirmed account loadout unavailable. "+reason+" ["+code+"]";
}
export async function loadPersonalDefense(baseIdentity:PlayerIdentity,specializations:boolean|1|2=false):Promise<PersonalDefense>{
 const scope=captureOwnVisualScope();
 const response=await request("/webapp/tactical-foundation/realtime-personal-loadout",specializations?{skillSpecializationsVersion:specializations===2?2:1}:{});
 const personal=parsePersonalDefense(response.loadout,baseIdentity);
 rememberAcceptedOwnVisual(personal.identity,scope);
 return personal;
}
