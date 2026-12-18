/** Server-owned Tactical Arena client. Never runs the prototype engine or sends a combat state. */
import type { BattleEvent, BattleState, Cell, CombatUnit } from "../combat/types";
import { FoundationProgressionError, request } from "./foundationProgression";

const ROOT="/webapp/tactical-arena/";
const obj=(v:unknown):Record<string,unknown>=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:fail();
const fail=():never=>{throw new FoundationProgressionError("invalid_tactical_arena_response");};
const nat=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
const text=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=160;
const id=(v:unknown):v is string=>text(v)&&/^[a-z0-9:_-]+$/i.test(v);
const publicSkinKey=(v:unknown)=>typeof v==="string"&&/^[a-zA-Z0-9_-]{1,64}$/.test(v)?v:undefined;
const localArt=(v:unknown)=>typeof v==="string"&&/^\/(?:images|assets)\/[\w/.-]+\.(?:webp|png|jpe?g)$/i.test(v)&&!v.split("/").includes("..")?v:undefined;
export const arenaRosterArt:Record<string,string>={
  alpha:"/images/tactical_ops/alpha-portrait.jpg",
  ranged:"/images/tactical_ops/cnc_portrait.webp",
  skirmisher:"/images/tactical_ops/cnc_portrait.webp",
  support:"/images/tactical_ops/ally03.png",
};
// The service owns the frozen asset selection, including species. Do not derive
// a URL from a nickname or accidentally fetch untrusted remote images.
const huskyAlphaPortrait="/images/pet_progression/v1/husky_alpha.webp";
// The signed catalog emits this absolute first-party portrait. Load only this
// exact alias from our own origin; never infer species from player-facing names.
const wolfPortrait="/images/pet_progression/v1/icywolf_alpha.webp";
const art=(v:unknown)=>v==="https://app.alphahusky.win"+wolfPortrait?wolfPortrait:v==="https://app.alphahusky.win"+huskyAlphaPortrait?huskyAlphaPortrait:localArt(v)??(typeof v==="string"&&/^https:\/\/res\.cloudinary\.com\/dnjwvxinh\/image\/upload\/(?:v[0-9]+\/)?pets\/[a-z0-9_-]+\.(?:webp|png|jpe?g)$/i.test(v)?v:undefined);
export type ArenaCommand = { turn:number } & ({type:"move"}&Cell | {type:"skill";skillId:string;targetId?:string} | {type:"skip"});
export type ArenaLegal = ArenaCommand & {name:string};
export type ArenaOutcome = {outcome:"victory"|"defeat"|"draw";reason:string;round:number};
export type ArenaLog = {round:number;turn:number;actorId:string|null;team:"ally"|"enemy"|null;command:string;skillId?:string;events:BattleEvent[]};
export type ArenaView = {battle:BattleState;score:{ally:number;enemy:number};result:ArenaOutcome|null;zone:Cell[];cols:number;rows:number;log:ArenaLog[]};
export type ArenaRankReceipt = {rated:true;change:{delta:number;points:number;position:number}|null};
export type ArenaQualification = {rated:boolean;reason:"pair_limit"|"rating_gap"|"training"|"disabled"|null};
export type ArenaRankPosition = {points:number;position:number};
export type ArenaRankRow = ArenaRankPosition & {name:string;you:boolean;challenge:ArenaOpponent|null;skinKey?:string};
export type ArenaLeaderboard = {rows:ArenaRankRow[];self:ArenaRankPosition|null};
export type ArenaPreview = {ally:ArenaRosterUnit[];enemy:ArenaRosterUnit[];ranking?:ArenaQualification};
export type ArenaMatch = ArenaView & {id:string;revision:number;legal:ArenaLegal[];ranking?:ArenaRankReceipt};
export type ArenaRosterUnit = {name:string;role:string;hp:number;atk:number;def?:number;spd:number;move:number;discipline:string|null;portrait?:string;skinKey?:string;skills:{name:string;id?:string}[]};
export type ArenaOpponent = {id:string;name:string;training:boolean;composition:string[];skinKey?:string};
export type ArenaHistory = {id:string; direction:"attack"|"defense"; opponent:string; training:boolean; revision:number|null;
  result:ArenaOutcome["outcome"]; finishedAt:number; you:number; rival:number; challenge:ArenaOpponent|null;opponentSkinKey?:string};
type ArenaStatChange = {unit:"alpha"|"pet";stat:"hp"|"atk"|"def"|"spd";published:number;current:number};
function statChanges(raw:unknown):ArenaStatChange[] {
  if(!Array.isArray(raw)||raw.length>8)return [];
  return raw.flatMap(row=>{
    if(!row||typeof row!=="object"||Array.isArray(row))return [];
    const v=obj(row);
    const unit=v.unit,stat=v.stat;
    if((unit!=="alpha"&&unit!=="pet")||(stat!=="hp"&&stat!=="atk"&&stat!=="def"&&stat!=="spd")||!nat(v.published)||!nat(v.current)||v.published===v.current)return [];
    return [{unit,stat,published:v.published,current:v.current}];
  });
}
type ArenaCompetition = {build:{savedSquadIds:string[]|null;published:{name:string;squadIds:string[];composition:string[];available:boolean;freshness?:"current"|"outdated";statChanges:ArenaStatChange[]}|null}; history:ArenaHistory[]};
export type ArenaState = {enabled:boolean;opponents:ArenaOpponent[];challenger:{options:{id:string;name:string}[];squadIds:string[]};match:ArenaMatch|null;published:boolean;competition?:ArenaCompetition;leaderboard?:ArenaLeaderboard};
export type ArenaReplay = {frames:ArenaView[]};
const cell=(v:unknown,cols:number,rows:number):v is Cell=>{const p=obj(v);return nat(p.c)&&p.c<cols&&nat(p.r)&&p.r<rows;};
function unit(raw:unknown,cols:number,rows:number):CombatUnit{
  const u=obj(raw);
  if(!id(u.id)||!text(u.name)||!text(u.role)||!["ally","enemy"].includes(String(u.team))||!cell(u,cols,rows)||
     !nat(u.hp)||!nat(u.maxHp)||u.maxHp===0||u.hp>u.maxHp||typeof u.defeated!=="boolean"||
     !Array.isArray(u.statuses)||u.statuses.length>60||!u.statuses.every(s=>s&&typeof s==="object"&&id(s.id)&&id(s.type))||
     !Array.isArray(u.skillIds)||!u.skillIds.every(id))fail();
  return {...u,sprite:art(u.sprite)??arenaRosterArt[String(u.role)]??"",attackSprite:art(u.attackSprite),portrait:art(u.portrait)} as unknown as CombatUnit;
}
function frame(raw:unknown, fallback?: Pick<ArenaView,"cols"|"rows"|"zone">):ArenaView{
  const v=obj(raw), cols=v.cols??fallback?.cols,rows=v.rows??fallback?.rows;
  if(cols!==10||rows!==7)fail();
  const b=obj(v.battle), s=obj(v.score), zone=v.zone??fallback?.zone;
  if(!Array.isArray(b.units)||b.units.length!==6||!nat(b.round)||b.round<1||!nat(b.unitTurn)||
    !nat(s.ally)||!nat(s.enemy)||!Array.isArray(zone)||zone.length>6||!zone.every(c=>cell(c,cols,rows)))fail();
  const units=(b.units as unknown[]).map(u=>unit(u,cols,rows));
  if(new Set(units.map(u=>u.id)).size!==6||units.filter(u=>u.team==="ally").length!==3)fail();
  const result=v.result==null?null:obj(v.result);
  if(result&&(!["victory","defeat","draw"].includes(String(result.outcome))||!text(result.reason)||!nat(result.round)))fail();
  if(!Array.isArray(v.log)||v.log.length>1800)fail();
  const log=(v.log as unknown[]).map(item=>{
    const row=obj(item);
    if(!nat(row.round)||!nat(row.turn)||!text(row.command)||!Array.isArray(row.events)||row.events.length>64||
      !row.events.every(e=>e&&typeof e==="object"&&id(e.type)))fail();
    return row as unknown as ArenaLog;
  });
  return {battle:{...b,units} as unknown as BattleState,cols,rows,score:{ally:s.ally,enemy:s.enemy},zone,log,result:result as ArenaOutcome|null};
}
function match(raw:unknown):ArenaMatch{
  const m=obj(raw),v=frame(raw);
  if(!id(m.id)||!nat(m.revision)||!Array.isArray(m.legal)||m.legal.length>192)fail();
  const legal=(m.legal as unknown[]).map(entry=>{
    const c=obj(entry);
    if(!nat(c.turn)||c.turn!==v.battle.unitTurn)return fail();
    if(c.type==="move"&&cell(c,v.cols,v.rows))return {type:"move",turn:c.turn,c:c.c,r:c.r,name:"Move"} as const;
    if(c.type==="skip")return {type:"skip",turn:c.turn,name:"End turn"} as const;
    if(c.type==="skill"&&id(c.skillId)&&(c.targetId===undefined||id(c.targetId)&&v.battle.units.some(u=>u.id===c.targetId)))return {
      type:"skill",turn:c.turn,skillId:c.skillId,name:text(c.name)?c.name:c.skillId,...(id(c.targetId)?{targetId:c.targetId}:{})
    } as const;
    return fail();
  });
  if(v.result?legal.length!==0:!v.battle.units.some(u=>u.id===v.battle.activeId&&u.team==="ally"&&!u.defeated)||legal.length===0)fail();
  const r=m.ranking===undefined?undefined:obj(m.ranking);
  let ranking:ArenaRankReceipt|undefined;
  if(r){
    if(r.rated!==true)return fail();
    const c=r.change===null?null:obj(r.change);
    if(c&&!Number.isSafeInteger(c.delta)||Boolean(c)!==Boolean(v.result))return fail();
    ranking={rated:true,change:c?{...rankPosition(c),delta:c.delta as number}:null};
  }
  return {...v,id:m.id,revision:m.revision,legal,ranking};
}
function roster(raw:unknown):ArenaRosterUnit[] {
  const list=Array.isArray(raw)?raw:obj(raw).composition;
  if(!Array.isArray(list)||list.length>3)return fail();
  return list.map(v=>{
    const u=obj(v);
    if(!text(u.name)||!text(u.role)||!nat(u.hp)||!nat(u.atk)||!nat(u.spd)||!nat(u.move)||!Array.isArray(u.skills)||u.skills.length>16)fail();
    return {name:u.name,role:u.role,hp:u.hp,atk:u.atk,def:nat(u.def)?u.def:undefined,spd:u.spd,move:u.move,discipline:text(u.discipline)?u.discipline:null,portrait:art(u.portrait)??art(u.sprite),skinKey:publicSkinKey(u.skinKey),
      skills:(u.skills as unknown[]).map(k=>{const skill=obj(k),name=skill.name;if(!text(name))return fail();return {name,id:id(skill.id)?skill.id:undefined};})};
  });
}
function opponent(raw:unknown):ArenaOpponent {
  const r=obj(raw);
  if(!id(r.id)||!text(r.name)||typeof r.training!=="boolean"||!Array.isArray(r.composition)||r.composition.length>3||!r.composition.every(text))return fail();
  return {id:r.id,name:r.name,training:r.training,composition:r.composition,skinKey:r.training?undefined:publicSkinKey(r.skinKey)};
}
function squad(raw:unknown):string[] {
  if(!Array.isArray(raw)||raw.length!==3||!raw.every(id)||new Set(raw).size!==3||raw[0]!=="alpha")return fail();
  return raw;
}
function competition(raw:unknown):ArenaCompetition {
  const c=obj(raw), b=obj(c.build), p=b.published===null?null:obj(b.published);
  if(p&&(!text(p.name)||!Array.isArray(p.composition)||p.composition.length!==3||!p.composition.every(text)||typeof p.available!=="boolean"))return fail();
  if(!Array.isArray(c.history)||c.history.length>12)return fail();
  const history=c.history.map(item=>{
    const h=obj(item);
    if(!id(h.id)||(h.direction!=="attack"&&h.direction!=="defense")||!text(h.opponent)||typeof h.training!=="boolean"||
       (h.revision!==null&&(h.direction!=="attack"||!nat(h.revision)))||
       (h.result!=="victory"&&h.result!=="defeat"&&h.result!=="draw")||
       !nat(h.finishedAt)||!nat(h.you)||!nat(h.rival))return fail();
    const challenge=h.challenge===null?null:opponent(h.challenge);
    if(challenge?.training||h.training&&(challenge||h.direction==="defense"))return fail();
    return {id:h.id,direction:h.direction,opponent:h.opponent,training:h.training,revision:h.revision,
        result:h.result,finishedAt:h.finishedAt,you:h.you,rival:h.rival,challenge,opponentSkinKey:h.training?undefined:publicSkinKey(h.opponentSkinKey)} as ArenaHistory;
  });
  return {build:{savedSquadIds:b.savedSquadIds===null?null:squad(b.savedSquadIds),
    published:p?{name:p.name as string,squadIds:squad(p.squadIds),composition:p.composition as string[],available:p.available===true,freshness:p.freshness==="outdated"||p.freshness==="current"?p.freshness:undefined,statChanges:statChanges(p.statChanges)}:null},history};
}
function rankPosition(raw:unknown):ArenaRankPosition{
  const v=obj(raw);
  if(!Number.isSafeInteger(v.points)||!nat(v.position)||v.position<1)return fail();
  return {points:v.points as number,position:v.position};
}
function leaderboard(raw:unknown):ArenaLeaderboard{
  const v=obj(raw);
  if(!Array.isArray(v.rows)||v.rows.length>24)return fail();
  const rows=v.rows.map(value=>{
    const r=obj(value);
    if(!text(r.name)||typeof r.you!=="boolean")return fail();
    const challenge=r.challenge===null?null:opponent(r.challenge);
    if(challenge&&(r.you||challenge.training))return fail();
    return {...rankPosition(r),name:r.name,you:r.you,challenge,skinKey:publicSkinKey(r.skinKey)};
  });
  return {rows,self:v.self===null?null:rankPosition(v.self)};
}
function qualification(raw:unknown):ArenaQualification{
  const v=obj(raw);
  if(v.rated===true&&v.reason===null)return {rated:true,reason:null};
  if(v.rated===false&&(v.reason==="pair_limit"||v.reason==="rating_gap"||v.reason==="training"||v.reason==="disabled"))
    return {rated:false,reason:v.reason};
  return fail();
}
function state(raw:unknown):ArenaState{
  const v=obj(raw);
  if(typeof v.enabled!=="boolean"||!Array.isArray(v.opponents)||v.opponents.length>12)fail();
  const c=v.challenger==null?{options:[],squadIds:[]}:obj(v.challenger);
  if(!Array.isArray(c.options)||c.options.length>16||!Array.isArray(c.squadIds)||c.squadIds.length>3||!c.squadIds.every(id))return fail();
  const options=(c.options as unknown[]).map(value=>{const a=obj(value);if(!id(a.id)||!text(a.name))return fail();return {id:a.id,name:a.name};});
  return {enabled:v.enabled,challenger:{options,squadIds:c.squadIds},published:v.published===true,
    opponents:(v.opponents as unknown[]).map(opponent),match:v.match==null?null:match(v.match),
    competition:v.competition==null?undefined:competition(v.competition),
    leaderboard:v.leaderboard===undefined?undefined:leaderboard(v.leaderboard)};
}
export const loadArenaState=async()=>state(await request(ROOT+"state"));
export const startArenaMatch=async(opponentId:string,squadIds:string[],expectedRated?:boolean)=>
  match((await request(ROOT+"start",{opponentId,squadIds,...(expectedRated===undefined?{}:{expectedRated})})).match);
export async function previewArenaMatch(opponentId:string,squadIds:string[]):Promise<ArenaPreview>{
 const v=obj((await request(ROOT+"preview",{opponentId,squadIds})).preview);
 const lineups=obj(v.lineups);
 const ally=roster(lineups.ally),enemy=roster(lineups.enemy);
 if(ally.length!==3||enemy.length!==3)return fail();
 return {ally,enemy,ranking:v.ranking===undefined?undefined:qualification(v.ranking)};
}
export const setArenaPublished=async(publish:boolean,squadIds:string[])=>{
 await request(ROOT+(publish?"publish":"unpublish"),publish?{squadIds}:{});
 return loadArenaState();
};
export const saveArenaBuild=async(squadIds:string[])=>{
 await request(ROOT+"save-build",{squadIds});
 return loadArenaState();
};
export async function commandArenaMatch(current:ArenaMatch,legal:ArenaLegal){
  const {name:_,...command}=legal;
  const next=match((await request(ROOT+"command",{matchId:current.id,expectedRevision:current.revision,command})).match);
  if(next.id!==current.id||next.revision!==current.revision+1)fail();
  return next;
}
export async function loadArenaReplay(current:Pick<ArenaMatch,"id"|"revision">):Promise<ArenaReplay>{
  const raw=obj((await request(ROOT+"replay",{matchId:current.id})).replay);
  if(raw.id!==current.id||raw.revision!==current.revision)return fail();
  const full=frame(raw);
  if(!full.result||!raw.opening||!Array.isArray(raw.log)||raw.log.length>599)return fail();
  const compact=(value:unknown,log:ArenaLog[],round:number):ArenaView=>{
    const f=obj(value),score=obj(f.score);
    if(!nat(score.ally)||!nat(score.enemy)||!Array.isArray(f.units)||f.units.length!==6||
      !(f.activeId===null||typeof f.activeId==="string"&&full.battle.units.some(u=>u.id===f.activeId)))return fail();
    if(new Set(f.units.map(x=>obj(x).id)).size!==6)return fail();
    const units=(f.units as unknown[]).map(entry=>{
      const u=obj(entry),base=full.battle.units.find(x=>x.id===u.id);
      if(!base||!cell(u,full.cols,full.rows)||!nat(u.hp)||u.hp>base.maxHp||u.maxHp!==base.maxHp||
        typeof u.defeated!=="boolean"||!Array.isArray(u.statuses)||u.statuses.length>60)return fail();
      const statuses=u.statuses.map((value,i)=>{
        const st=obj(value);
        if(!id(st.type)||!nat(st.duration))return fail();
        return {id:`replay-${i}`,type:st.type,source:"arena-replay",duration:st.duration,value:0};
      }) as CombatUnit["statuses"];
      return {...base,c:u.c,r:u.r,hp:u.hp,defeated:u.defeated,statuses};
    });
    return {...full,log,result:null,score:{ally:score.ally,enemy:score.enemy},
      battle:{...full.battle,round,activeId:f.activeId as string|null,units}};
  };
  const frames=[compact(raw.opening,[],1),...(raw.log as unknown[]).map((entry,i)=>compact(obj(entry).frame,full.log.slice(0,i+1),full.log[i].round))];
  // Verify the displayed tape closes on the same confirmed result and does not send any write request.
  const end=frames.at(-1)!;
  if(end.score.ally!==full.score.ally||end.score.enemy!==full.score.enemy||!end.battle.units.every(u=>{
    const v=full.battle.units.find(x=>x.id===u.id);
    return v?.hp===u.hp&&v.c===u.c&&v.r===u.r&&v.defeated===u.defeated;
  }))fail();
  frames[frames.length-1]={...end,result:full.result};
  return {frames};
}
