/** Local audited art contract, not player-supplied data. No renderer needs to
 * know the artist's API or the source Cloudinary location. */
export const directions = ["front", "back", "left", "right"] as const;
export type Direction = typeof directions[number];
export type Pose = "idle" | "ready" | "stride" | "strike" | "rend" | "hit" | "down";
type Sequence = readonly number[];
export type CharacterPack = Readonly<{
  directory:string;
  cell:Readonly<{width:number;height:number;columns:number;rows:number;footX:number;footY:number}>;
  poses:Readonly<Partial<Record<Pose,Sequence>>>;
  // Documentation/telemetry excludes synthesized or unverified key art.
  idleMs?:number;
  idleDirectory?:string;
  preserveLegacyRightContact?:boolean;
  authored?:Readonly<Partial<Record<Direction,Readonly<Record<number,string>>>>>;
}>;
const cell=Object.freeze({width:128,height:184,columns:5,rows:4,footX:64,footY:180});
const referencePoses={
  idle:[0],ready:[1],stride:[2,3,4,5,6,7,8,9],
  strike:[10,11,12],rend:[13,14,15],hit:[16,12,1],down:[17,18,19],
} as const;
const defaultPack={directory:"default_combat_v1",cell,poses:referencePoses,
  authored:{right:{11:"strike",14:"rend",16:"hit",19:"defeat"}}} satisfies CharacterPack;
export const characterPacks:Readonly<Record<string,CharacterPack>>=Object.freeze({
  default:defaultPack,lunarhowl:defaultPack,
  frostborn:{directory:"frostborn_v1",cell,poses:referencePoses},
  bloodmoon_whisper:{directory:"bloodmoon_whisper_v1",cell,poses:referencePoses},
});
export function characterPack(key:unknown):CharacterPack|null{
  return typeof key==="string"&&Object.prototype.hasOwnProperty.call(characterPacks,key)?characterPacks[key]:null;
}
export const characterAtlasUrl=(pack:CharacterPack,facing:Direction)=>
  `/images/tactical_ops/${pack.directory}/${facing}.webp`;


// Standard, live local Alpha only. The original pack is deliberately not overwritten.
const factoryDefault={...defaultPack,directory:"default_combat_v1_living_v1",idleMs:167,preserveLegacyRightContact:true} satisfies CharacterPack;
const factoryPacks:Readonly<Record<string,CharacterPack>>=Object.freeze({
  default:factoryDefault,lunarhowl:factoryDefault,
  frostborn:{...characterPacks.frostborn,directory:"frostborn_v1_living_v1",idleMs:167},
  bloodmoon_whisper:{...characterPacks.bloodmoon_whisper,idleDirectory:"bloodmoon_whisper_v1_living_v1",idleMs:167},
});
export function characterFactoryPack(key:unknown):CharacterPack|null {
  return typeof key==="string" && Object.prototype.hasOwnProperty.call(factoryPacks,key)?factoryPacks[key]:null;
}
export const characterIdleAtlasUrl=(pack:CharacterPack,facing:Direction)=>
  `/images/tactical_ops/${pack.idleDirectory??pack.directory}/idle/${facing}_idle.webp`;
