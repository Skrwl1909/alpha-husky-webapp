/** Versioned authenticated read-only loadout for session-local practice.
 * Never derive combat power from the DOM, stale progression or an accepted mission.
 */
import {request} from "./foundationProgression";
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

export type PersonalDefense={available:CombatUnit[];identity:PlayerIdentity;petRole:string|null;alphaLevel:number;gearSummary:string;accountRevision:number};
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
 const roster=applyRunCombatProfile(withTeammateSidegrades(withFieldRend(withTacticalPetArchetype(spawns,role),rend),{
  packMastery:pack,kodaSidegrade:choice(x.kodaSidegrade),shadowSidegrade:choice(x.shadowSidegrade),...(commander==="directed-signal-v1"?{acceptedCommanderOption:commander}:{})
 }),workerProfile(v3,power),v2);
 const available=roster.map(s=>{
  const def=s.unitDef||UNIT_DEFS[s.defId],u=rtCombatUnit(s.id,def,{c:0,r:0},undefined,growth);
  return s.id==="alpha"?{...u,name:identity.unitName,portrait:identity.portraitUrl,sprite:identity.spriteUrl,attackSprite:identity.attackSpriteUrl,identitySource:identity.source}:u;
 });
 const gearNames={strength:"STR",agility:"AGI",defense:"DEF",vitality:"VIT",intelligence:"INT",luck:"LCK"};
 const gearSummary=Object.entries(v2.alpha.gear).filter(([,n])=>n!==0).map(([k,n])=>(n>0?"+":"")+n+" "+gearNames[k as keyof typeof gearNames]).join(" · ");
 return{available,identity,petRole:role??null,alphaLevel:v2.alpha.level,gearSummary,accountRevision:growth.revision};
}
export async function loadPersonalDefense(baseIdentity:PlayerIdentity):Promise<PersonalDefense>{
 const response=await request("/webapp/tactical-foundation/realtime-personal-loadout");
 return parsePersonalDefense(response.loadout,baseIdentity);
}
