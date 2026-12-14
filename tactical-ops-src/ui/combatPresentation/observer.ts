import {tacticalExchange, type TacticalExchange} from "./tacticalLens";
import { planConfirmedTraversals, type ConfirmedTraversal } from "./motion";
import type { BattleEvent, BattleState, CombatUnit } from "../../combat/types";
import { FALLBACK_SPRITE } from "../../data/units";
import { isCombatClipReady, preloadCombatPresentationAssets } from "./atlas";
export { preloadCombatPresentationAssets } from "./atlas";

export interface CombatFrameKey {runId:string;revision:number;frameIndex:number}
export interface ConfirmedCombatFrame extends CombatFrameKey {
  missionId:string|null;
  before:BattleState;
  after:BattleState;
  events:readonly BattleEvent[];
  skillId:string|null;
  interrupted:boolean;
  contactMs:number;
  reducedMotion?:boolean;
  /** Observer callers can also decline default-art replacement for custom identity. */
  allowDefaultAlpha?:boolean;
}
export type RC4Clip = "alpha-strike"|"alpha-rend"|"hound-bulwark-hit"|"hound-bulwark-down";
export type RC4Direction = "front"|"left"|"back"|"right";
export interface RC4Selection extends CombatFrameKey {
  actorId:string;targetId:string;
  attacker:RC4Clip;target:RC4Clip|null;
  attackerFacing:RC4Direction;targetFacing:RC4Direction;
  contactMs:number;
}
interface ActivePresentation extends RC4Selection {phase:"approach"|"contact";start:number;contactAt:number|null}
interface PresentationSnapshot {enabled:boolean;active:ActivePresentation|null;traversals:Readonly<Record<string,ConfirmedTraversal>>;exchange?:TacticalExchange|null}
const OFF:PresentationSnapshot={enabled:false,active:null,traversals:{}};
let snapshot=OFF;
const listeners=new Set<()=>void>();
const watermarks=new Map<string,CombatFrameKey>();
const attackMarks=new Map<string,CombatFrameKey>();
const clock=()=>typeof performance!=="undefined"?performance.now():Date.now();
const prefersReducedMotion=()=>typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
const safeInt=(n:number)=>Number.isSafeInteger(n)&&n>=0;
const exactAlpha=(u:CombatUnit|undefined):u is CombatUnit=>!!u&&u.id==="alpha"&&u.defId==="alpha"&&u.team==="ally"&&u.role==="alpha"&&
  u.sprite===FALLBACK_SPRITE&&u.identitySource!=="skin"&&u.identitySource!=="character-image"&&!u.defeated&&u.hp>0;
const exactBulwark=(u:CombatUnit)=>u.team==="enemy"&&u.role==="hostile"&&u.defId==="hostile"&&u.archetype==="BULWARK";

function direction(from:CombatUnit,to:CombatUnit):RC4Direction {
  const dx=to.c-from.c,dy=to.r-from.r;
  return Math.abs(dx)>=Math.abs(dy)?dx>0?"right":"left":dy>0?"front":"back";
}

/** Pure selection. The accepted damage event and matching HP delta/defeat
 * establish contact, never the requested skill or the animation itself. */
export function selectConfirmedCombatFrame(input:ConfirmedCombatFrame):RC4Selection|null {
  if(input.missionId!=="silent-route-dead-air"||input.interrupted||input.reducedMotion||input.allowDefaultAlpha===false||
    !input.runId||!safeInt(input.revision)||!safeInt(input.frameIndex)||!Number.isFinite(input.contactMs)||input.contactMs<=0||
    (input.skillId!=="alpha-strike"&&input.skillId!=="alpha-rend"))return null;
  const actor=input.before.units.find(u=>u.id===input.before.activeId);
  if(!exactAlpha(actor))return null;
  const damages=input.events.filter(event=>event.type==="damage");
  if(damages.length!==1)return null;
  const damage=damages[0],targetId=damage.unitId;
  if(!targetId||typeof damage.amount!=="number"||!Number.isFinite(damage.amount)||damage.amount<=0)return null;
  const target=input.before.units.find(u=>u.id===targetId),after=input.after.units.find(u=>u.id===targetId);
  if(!target||!after||target.team!=="enemy"||target.defeated||target.hp<=0||after.hp!==Math.max(0,target.hp-damage.amount)||
    (target.c===actor.c&&target.r===actor.r))return null;
  if(input.events.some(e=>["damage","heal","defeat","status"].includes(e.type)&&e.unitId!==undefined&&e.unitId!==actor.id&&e.unitId!==targetId))return null;
  const defeat=input.events.some(e=>e.type==="defeat"&&e.unitId===targetId);
  if(defeat!==after.defeated||defeat!==(after.hp===0))return null;
  return {
    runId:input.runId,revision:input.revision,frameIndex:input.frameIndex,actorId:actor.id,targetId,
    attacker:input.skillId,target:exactBulwark(target)?defeat?"hound-bulwark-down":"hound-bulwark-hit":null,
    attackerFacing:direction(actor,target),targetFacing:direction(target,actor),contactMs:input.contactMs,
  };
}

function publish(next:PresentationSnapshot) {
  snapshot=next;
  for(const listener of listeners) listener();
}
export function readCombatPresentation(){return snapshot}
export function subscribeCombatPresentation(listener:()=>void){
  listeners.add(listener);return ()=>{listeners.delete(listener)};
}
/** In-memory switch used by the host and A/B tests. Never reads a public
 * query, storage or account; production-candidate entry defers atlas work. */
export function setCombatPresentationAB(enabled:boolean, preload=true) {
  if(snapshot.enabled===enabled)return;
  watermarks.clear();
  attackMarks.clear();
  if(enabled&&preload) void preloadCombatPresentationAssets();
  publish(enabled?{enabled:true,active:null,traversals:{}}:OFF);
}
const same=(a:CombatFrameKey,b:CombatFrameKey)=>a.runId===b.runId&&a.revision===b.revision&&a.frameIndex===b.frameIndex;
function freshFrame(input:CombatFrameKey) {
  if(!snapshot.enabled||!input.runId||!safeInt(input.revision)||!safeInt(input.frameIndex))return false;
  const last=watermarks.get(input.runId);
  if(last&&(input.revision<last.revision||input.revision===last.revision&&input.frameIndex<=last.frameIndex))return false;
  watermarks.delete(input.runId);
  watermarks.set(input.runId,{runId:input.runId,revision:input.revision,frameIndex:input.frameIndex});
  if(watermarks.size>8)watermarks.delete(watermarks.keys().next().value!);
  return true;
}

/** Shared renderer-independent entry for a newly accepted server frame. */
export function observeConfirmedPresentation(input:ConfirmedCombatFrame) {
  if(!freshFrame(input))return [];
  const frame={...input,reducedMotion:input.reducedMotion||prefersReducedMotion()};
  const paths=planConfirmedTraversals(frame);
  if(paths.length>0)publish({...snapshot,traversals:{
    ...Object.fromEntries(Object.entries(snapshot.traversals).filter(([,v])=>v.runId===input.runId)),
    ...Object.fromEntries(paths.map(p=>[p.unitId,p])),
  }});
  return paths;
}

/** Attack clips share the frame key, but register at the original V3 attack beat. */
export function observeConfirmedCombatFrame(input:ConfirmedCombatFrame):RC4Selection|null {
  if(!snapshot.enabled||!input.runId||!safeInt(input.revision)||!safeInt(input.frameIndex))return null;
  const last=attackMarks.get(input.runId);
  if(last&&(input.revision<last.revision||input.revision===last.revision&&input.frameIndex<=last.frameIndex))return null;
  attackMarks.delete(input.runId);
  attackMarks.set(input.runId,{runId:input.runId,revision:input.revision,frameIndex:input.frameIndex});
  if(attackMarks.size>8)attackMarks.delete(attackMarks.keys().next().value!);
  const presentationInput={...input,reducedMotion:input.reducedMotion||prefersReducedMotion()};
  const exchange=tacticalExchange(presentationInput);
  const eligible=selectConfirmedCombatFrame(presentationInput);
  const selected=eligible&&isCombatClipReady(eligible.attacker)
    ?{...eligible,target:eligible.target&&isCombatClipReady(eligible.target)?eligible.target:null}:null;
  if(selected||snapshot.active||exchange||snapshot.exchange)publish({...snapshot,exchange,active:selected?{...selected,phase:"approach",start:clock(),contactAt:null}:null});
  return selected;
}
export function confirmCombatPresentationContact(key:CombatFrameKey, damageTargetId?:string) {
  const exchange=snapshot.exchange;
  if(exchange&&!exchange.contact&&same(exchange,key)&&damageTargetId===exchange.targetId){
    publish({...snapshot,exchange:{...exchange,contact:true}});
  }
  const active=snapshot.active;
  if(!active||active.phase!=="approach"||!same(active,key)||(damageTargetId!==undefined&&damageTargetId!==active.targetId))return;
  publish({...snapshot,active:{...active,phase:"contact",contactAt:clock()}});
}
export function endCombatPresentation(runId:string) {
  const active=snapshot.active?.runId===runId?null:snapshot.active;
  const exchange=snapshot.exchange?.runId===runId?null:snapshot.exchange;
  if(active!==snapshot.active||exchange!==snapshot.exchange)publish({...snapshot,active,exchange});
}
export function resetCombatPresentation(runId:string) {
  const traversals=Object.fromEntries(Object.entries(snapshot.traversals).filter(([,v])=>v.runId!==runId));
  const exchange=snapshot.exchange?.runId===runId?null:snapshot.exchange;
  if(snapshot.active?.runId===runId||exchange!==snapshot.exchange||Object.keys(traversals).length!==Object.keys(snapshot.traversals).length)
    publish({...snapshot,traversals,exchange,active:snapshot.active?.runId===runId?null:snapshot.active});
}
