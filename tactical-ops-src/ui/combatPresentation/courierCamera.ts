import type { CombatFrameKey, ConfirmedCombatFrame } from "./observer";
import { fieldPercent, inBounds } from "../../combat/movement";
import { canonicalGrowthSkillId } from "../../data/playerGrowth";

type Point = ReturnType<typeof fieldPercent>;
export interface CourierExchange extends CombatFrameKey {
  from: Point; target: Point; targetId: string;
  kind: "strike" | "rend"; contactMs: number; contact: boolean;
}

export function courierExchange(input: ConfirmedCombatFrame): CourierExchange | null {
  if(input.missionId!=="dead-relay-courier" || input.interrupted || input.reducedMotion ||
     !input.skillId || !Number.isFinite(input.contactMs) || input.contactMs<100 || input.contactMs>700) return null;
  const skill=canonicalGrowthSkillId(input.skillId);
  if(skill!=="alpha-strike" && skill!=="alpha-rend") return null;
  const source=input.before.units.find(u=>u.id===input.before.activeId && u.team==="ally" && u.role==="alpha");
  const landed=input.events.filter(e=>e.type==="damage");
  const hit=landed[0];
  if(!source || source.defeated || landed.length!==1 || !hit?.text || !hit.unitId ||
     !Number.isFinite(hit.amount) || (hit.amount??0)<=0) return null;
  const target=input.before.units.find(u=>u.id===hit.unitId && u.team==="enemy" && !u.defeated);
  const resolved=input.after.units.find(u=>u.id===hit.unitId);
  const actor=input.after.units.find(u=>u.id===source.id);
  if(!target||!resolved||!actor||resolved.hp!==Math.max(0,target.hp-(hit.amount??0))||
      target.c!==resolved.c||target.r!==resolved.r||
      !inBounds(actor.c,actor.r)||!inBounds(target.c,target.r)||
      (actor.c===target.c && actor.r===target.r))return null;
  return {runId:input.runId,revision:input.revision,frameIndex:input.frameIndex,
    from:fieldPercent(actor.c,actor.r),target:fieldPercent(target.c,target.r),targetId:target.id,
    kind:skill==="alpha-rend"?"rend":"strike",contactMs:input.contactMs,contact:false};
}

const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));

/** Compose a lens from the actual exchange endpoints. Wide exchanges zoom less,
 * and edge targets keep screen space. Does not change world / touch mapping. */
export function courierLens(e:CourierExchange) {
  const dx=Math.abs(e.target.x-e.from.x), dy=Math.abs(e.target.y-e.from.y);
  const zoom=Math.max(1,Math.min(e.kind==="rend"?1.86:1.70,86/(dx+27),72/(dy+30)));
  const aimX=e.target.x*.62+e.from.x*.38;
  const aimY=e.target.y*.62+e.from.y*.38-5;
  const max=50*(zoom-1);
  return { zoom,
    x:clamp((50-aimX)*zoom,-max,max),
    y:clamp((51-aimY)*zoom,-max,max),
  };
}

// Semi-implicit, substepped damping adapted from Cinderbanner (MIT).
// © 2026 Brett Prejeant, see docs/third-party/cinderbanner.MIT.txt.
const SUBSTEP=1/240;
function spring(x:number,v:number,target:number,omega:number,zeta:number,dt:number):[number,number] {
  let t=dt;
  while(t>0){
    const h=Math.min(SUBSTEP,t);t-=h;
    const a=-2*zeta*omega*v-omega*omega*(x-target);
    v+=a*h;x+=v*h;
  }
  return [x,v];
}

/** Precompute a bounded motion curve, so there's no persistent runtime tick. */
export function courierDamping(returning=false):number[] {
  let x=0,v=0;
  const samples=[0];
  for(let i=0;i<12;i++){
    [x,v]=spring(x,v,1,returning?14:10,1,.035);
    samples.push(x);
  }
  const end=samples.at(-1)!;
  return samples.map(n=>clamp(n/end,0,1));
}
