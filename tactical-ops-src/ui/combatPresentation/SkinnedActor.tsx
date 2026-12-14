import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { CombatUnit } from "../../combat/types";
import type { PlayerIdentity } from "../../host/identity";
import {anchoredBodySlices,hitBodyImpulse,hybridIdleSlices,hybridStrideCell} from "./tacticalPose";
import {characterAtlasUrl,characterPack,directions,type Direction,type Pose} from "./tacticalCharacterManifest";

type Beat = "windup" | "contact";
export type BattleSkin=string;
let qaOriginal = false;
let qaOriginalHounds = false;
/** Used only by the local, recorded combat A/B harness. */
export function setUnitPresentationComparison(originalSkins: boolean, originalHounds: boolean) {
  qaOriginal = originalSkins;
  qaOriginalHounds = originalHounds;
}
export const useUnifiedHoundArt = () => !qaOriginalHounds;
export function isPlayerVisualSlot(unit: CombatUnit) {
  return unit.team === "ally" && unit.id === "alpha" && unit.role === "alpha";
}

type AtlasSet = Map<Direction, HTMLImageElement>;
const jobs = new Map<AtlasId, Promise<AtlasSet | null>>();
const atlases = new Map<AtlasId, AtlasSet>();
export function useBattleSkinArt(identity: Pick<PlayerIdentity,"equippedBattleSkinKey">): BattleSkin | null {
  // Unknown or unresolved identity retains its previous directional art.
  // The existing authenticated identity resolver emits "default" explicitly.
  const key=identity.equippedBattleSkinKey;
  const pack=!qaOriginal?characterPack(key):null;
  const skin=pack&&key?key:null;
  const atlas=pack?.directory;
  const [, render] = useState(0);
  useEffect(() => {
    if (!pack || !atlas || atlases.has(atlas) || !document.createElement("canvas").getContext("2d")) return;
    let alive = true;
    if (!jobs.has(atlas)) jobs.set(atlas, Promise.all(directions.map(async direction => {
      const image = new Image();
      const complete = new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = reject;
      });
      image.src = characterAtlasUrl(pack,direction);
      await complete;
      if (image.naturalWidth !== pack.cell.width*pack.cell.columns || image.naturalHeight !== pack.cell.height*pack.cell.rows) throw Error("Unexpected tactical skin atlas");
      await image.decode?.();
      return [direction, image] as const;
    })).then(entries => {
      const set = new Map(entries);
      atlases.set(atlas, set);
      return set;
    }, () => null));
    void jobs.get(atlas)?.then(set => { if (alive && set) render(n => n + 1); });
    return () => { alive = false; };
  }, [atlas,pack]);
  return atlas && atlases.has(atlas) ? skin : null;
}

export function SkinnedActor({ skin, direction, pose, beat, duration, className, style, hybrid=false, breathe=false, strideMs=0, strides=1, grounded=false, reactionX=0, reactionY=0, attackX=0 }: {
  skin: BattleSkin; direction: Direction; pose: Pose; beat?: Beat; duration?: number;
  className?: string; style?: CSSProperties;
  hybrid?:boolean; breathe?:boolean; strideMs?:number; strides?:number;
  grounded?:boolean;reactionX?:number;reactionY?:number;attackX?:number;
}) {
  const node = useRef<HTMLCanvasElement>(null);
  const lastFrame = useRef(-1);
  const currentDirection = useRef(direction);
  const directionTiming = hybrid && pose!=="stride" ? direction : undefined;
  const pack=characterPack(skin);
  const authoredSwing=pose==="strike"||pose==="rend"
    ?!!pack?.authored?.[direction]?.[pack.poses[pose]?.[1]??-1]:false;
  const plantedContact=hybrid&&grounded&&
    (pose==="hit"&&(!!reactionX||!!reactionY)||authoredSwing&&!!attackX);
  const paint = (frame:number,breathPhase?:number,impulse?:{x:number;y:number}) => {
    const el=node.current,image=pack&&atlases.get(pack.directory)?.get(currentDirection.current);
    const ctx=el?.getContext("2d");
    if(!el||!image||!ctx||!pack)return;
    const {width,height,columns}=pack.cell;
    ctx.clearRect(0,0,width,height);
    const x=(frame%columns)*width,y=Math.floor(frame/columns)*height;
    if(breathPhase!==undefined||impulse){
      const lateral=currentDirection.current==="left"||currentDirection.current==="right";
      const slices=impulse?anchoredBodySlices(impulse.x,impulse.y):hybridIdleSlices(breathPhase!,lateral,pose==="ready");
      for(const row of slices)ctx.drawImage(image,x,y+row.from,width,row.to-row.from,row.shift,row.y0,width,row.y1-row.y0);
    }else ctx.drawImage(image,x,y,width,height,0,0,width,height);
    el.dataset.unitFrame=String(frame);
    const keypose=pack.authored?.[currentDirection.current]?.[frame];
    if(keypose)el.dataset.unitKeypose=keypose;else delete el.dataset.unitKeypose;
  };
  useLayoutEffect(() => {
    currentDirection.current = direction;
    if ((!hybrid||pose==="stride")&&lastFrame.current >= 0) paint(lastFrame.current);
  }, [direction, skin]);
  useLayoutEffect(() => {
    const el = node.current;
    if (!el||!pack) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let wasImpulsed=false;
    const publish = (frame:number,impulse?:{x:number;y:number}) => {
      if(lastFrame.current===frame&&!impulse&&!wasImpulsed)return;
      paint(frame,undefined,impulse);
      wasImpulsed=!!impulse;
      lastFrame.current=frame;
    };
    const began = performance.now();
    let handle=0,timer=0,idleFrame=0,disposed=false;
    const ready=pack.poses.ready?.[0]??pack.poses.idle?.[0]??0;
    const rest=()=>pose==="idle"?pack.poses.idle?.[0]??ready:ready;
    const idle=()=>{
      if(disposed||document.hidden||media.matches)return;
      const next=(++idleFrame%32)/32;
      paint(rest(),next);
      el.dataset.hybridIdle=String(idleFrame%32);
      timer=window.setTimeout(idle,105);
    };
    const tick = (now: number) => {
      if(disposed)return;
      const t=Math.max(0,now-began),reduced=media.matches;
      let next=rest(),loop=false,impulse:{x:number;y:number}|undefined;
      const group=pack.poses[pose];
      if(!reduced&&group?.length){
        if(pose==="stride"){
          const phase=hybrid&&strideMs?hybridStrideCell(t,strideMs,strides):2+Math.floor(t/55)%8;
          next=phase===1?ready:group[(phase-2)%group.length];
          loop=!hybrid||!strideMs||t<strideMs;
        }else if((pose==="strike"||pose==="rend")&&group.length>=3){
          const tail=Math.max(65,(duration??540)*(hybrid?.30:.24));
          const hold=hybrid?(pose==="rend"?86:58):76;
          const brace=hybrid?(pose==="rend"?58:24):35;
          if(beat==="windup")next=t<brace?ready:group[0];
          else if(beat==="contact")next=t<hold?group[1]:t<tail?group[2]:ready;
          loop=beat==="windup"?t<brace:beat==="contact"&&t<(hybrid?Math.max(tail,hold):tail);
          // Rooted Arena swing uses the accepted actor/receiver, never a new tile.
          if(plantedContact&&attackX&&((beat==="windup"&&t<brace)||(beat==="contact"&&t<hold))){
            impulse={x:attackX*(beat==="windup"?-2:3)*Math.max(0,1-t/(beat==="windup"?brace:hold)),y:0};
          }
        }else if(pose==="hit"){
          next=t<95?group[0]:t<180?group[1]??ready:ready;
          loop=t<180;
          if(hybrid&&(reactionX||reactionY)&&t<140)impulse=hitBodyImpulse(t,reactionX,reactionY);
        }else if(pose==="down"){
          next=t<70?group[0]:t<165?group[1]??group[0]:group[2]??group.at(-1)!;
          loop=t<165;
        }
      }
      publish(next,impulse);
      if(loop)handle=requestAnimationFrame(tick);
    };
    const refresh = () => {
      cancelAnimationFrame(handle);window.clearTimeout(timer);delete el.dataset.hybridIdle;
      // Repaint neutral when preferences change even if the atlas cell itself
      // stayed the same (the previous idle frame may have been deformed).
      if(hybrid&&(pose==="idle"||pose==="ready")){
        lastFrame.current=rest();
        paint(lastFrame.current);
        if(breathe&&!document.hidden&&!media.matches)timer=window.setTimeout(idle,105);
      }else tick(performance.now());
    };
    refresh();
    media.addEventListener?.("change", refresh);
    return () => {
      disposed=true;
      cancelAnimationFrame(handle);window.clearTimeout(timer);
      delete el.dataset.hybridIdle;
      media.removeEventListener?.("change",refresh);
    };
  }, [pose, beat, duration, hybrid, breathe, strideMs, strides, directionTiming, pack, plantedContact, reactionX, reactionY, attackX]);
  return <canvas ref={node} width={pack?.cell.width??128} height={pack?.cell.height??184} aria-hidden="true" data-unit-pose={pose} data-unit-skin={skin} data-facing={direction}
    data-unit-beat={beat} data-grounded-contact={plantedContact||undefined} data-hybrid-skin={hybrid||undefined} className={`t-skinned-actor ${className ?? ""}`}
    style={style} />;
}
