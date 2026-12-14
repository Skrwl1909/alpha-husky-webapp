import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { CombatUnit } from "../../combat/types";
import type { PlayerIdentity } from "../../host/identity";
import {hybridIdleSlices,hybridStrideCell} from "./tacticalPose";

type Direction = "front" | "back" | "left" | "right";
type Pose = "idle" | "ready" | "stride" | "strike" | "rend" | "hit" | "down";
type Beat = "windup" | "contact";
const directions = ["front", "back", "left", "right"] as const;
// Only complete, verified sets belong in this registry. Lookups do not use
// inventory previews or synthesize the path from arbitrary cosmetic keys.
const skins = {
  default: "default_combat_v1", lunarhowl: "default_combat_v1",
  frostborn: "frostborn_v1", bloodmoon_whisper: "bloodmoon_whisper_v1",
} as const;
export type BattleSkin = keyof typeof skins;
type AtlasId = (typeof skins)[BattleSkin];
const art = (atlas: AtlasId, direction: Direction) =>
  `/images/tactical_ops/${atlas}/${direction}.webp`;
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
export function useBattleSkinArt(identity: Pick<PlayerIdentity,"equippedBattleSkinKey"|"skinKey"|"skinUrl"|"source">, useKnownBase=false): BattleSkin | null {
  // A canonical equipped key always wins. Only the known base presentation
  // is opted into default art; unknown/custom/live cosmetics never get guessed.
  const base=useKnownBase&&!identity.equippedBattleSkinKey&&!identity.skinKey&&!identity.skinUrl&&
    (identity.source==="fallback"||identity.source==="equipped");
  const key = base ? "default" : identity.equippedBattleSkinKey;
  const skin: BattleSkin | null = !qaOriginal &&
    (key === "default" || key === "lunarhowl" || key === "frostborn" || key === "bloodmoon_whisper") ? key : null;
  const atlas = skin ? skins[skin] : null;
  const [, render] = useState(0);
  useEffect(() => {
    if (!atlas || atlases.has(atlas) || !document.createElement("canvas").getContext("2d")) return;
    let alive = true;
    if (!jobs.has(atlas)) jobs.set(atlas, Promise.all(directions.map(async direction => {
      const image = new Image();
      const complete = new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = reject;
      });
      image.src = art(atlas, direction);
      await complete;
      if (image.naturalWidth !== 640 || image.naturalHeight !== 736) throw Error("Unexpected tactical skin atlas");
      await image.decode?.();
      return [direction, image] as const;
    })).then(entries => {
      const set = new Map(entries);
      atlases.set(atlas, set);
      return set;
    }, () => null));
    void jobs.get(atlas)?.then(set => { if (alive && set) render(n => n + 1); });
    return () => { alive = false; };
  }, [atlas]);
  return atlas && atlases.has(atlas) ? skin : null;
}

export function SkinnedActor({ skin, direction, pose, beat, duration, className, style, hybrid=false, breathe=false, strideMs=0, strides=1 }: {
  skin: BattleSkin; direction: Direction; pose: Pose; beat?: Beat; duration?: number;
  className?: string; style?: CSSProperties;
  hybrid?:boolean; breathe?:boolean; strideMs?:number; strides?:number;
}) {
  const node = useRef<HTMLCanvasElement>(null);
  const lastFrame = useRef(-1);
  const currentDirection = useRef(direction);
  const directionTiming = hybrid && pose!=="stride" ? direction : undefined;
  const paint = (frame: number, breathPhase?:number) => {
    const el = node.current, image = atlases.get(skins[skin])?.get(currentDirection.current);
    const ctx = el?.getContext("2d");
    if (!el || !image || !ctx) return;
    ctx.clearRect(0, 0, 128, 184);
    const x=(frame%5)*128,y=Math.floor(frame/5)*184;
    if(breathPhase!==undefined){
      const lateral=currentDirection.current==="left"||currentDirection.current==="right";
      for(const row of hybridIdleSlices(breathPhase,lateral,pose==="ready")){
        ctx.drawImage(image,x,y+row.from,128,row.to-row.from,row.shift,row.y0,128,row.y1-row.y0);
      }
    } else ctx.drawImage(image,x,y,128,184,0,0,128,184);
    el.dataset.unitFrame = String(frame);
    // Only Right has actual authored keyframes in the Default source pack.
    if (skins[skin] === "default_combat_v1" && currentDirection.current === "right") {
      const keypose = ({11:"strike",14:"rend",16:"hit",19:"defeat"} as Record<number,string>)[frame];
      if (keypose) el.dataset.unitKeypose = keypose;
      else delete el.dataset.unitKeypose;
    } else delete el.dataset.unitKeypose;
  };
  useLayoutEffect(() => {
    currentDirection.current = direction;
    if ((!hybrid||pose==="stride")&&lastFrame.current >= 0) paint(lastFrame.current);
  }, [direction, skin]);
  useLayoutEffect(() => {
    const el = node.current;
    if (!el) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const publish = (frame: number) => {
      if (lastFrame.current === frame) return;
      paint(frame);
      lastFrame.current = frame;
    };
    const began = performance.now();
    let handle = 0,timer=0,idleFrame=0;
    const idle=()=>{
      if(document.hidden||media.matches)return;
      const next=(++idleFrame%32)/32;
      paint(pose==="ready"?1:0,next);
      el.dataset.hybridIdle=String(idleFrame%32);
      timer=window.setTimeout(idle,105);
    };
    const tick = (now: number) => {
      const t = Math.max(0, now - began), reduced = media.matches;
      let next = pose === "idle" ? 0 : 1, loop = false;
      if (!reduced) {
        if (pose === "stride") {
          next = hybrid&&strideMs ? hybridStrideCell(t,strideMs,strides) : 2 + Math.floor(t / 55) % 8;
          loop = !hybrid||!strideMs||t<strideMs;
        } else if (pose === "strike" || pose === "rend") {
          const base = pose === "strike" ? 10 : 13;
          // The impact pose is gated by the same release as established hit FX.
          // No estimated timer can reveal contact before a confirmed event.
          const tail = Math.max(65, (duration ?? 540) * (hybrid?.30:.24));
          const hold = hybrid?(pose==="rend"?86:58):76;
          const brace = hybrid?(pose==="rend"?58:24):35;
          next = beat === "windup" ? (t < brace ? 1 : base) : (t < hold ? base + 1 : t < tail ? base + 2 : 1);
          loop = beat === "windup" ? t < brace : t < (hybrid?Math.max(tail,hold):tail);
        } else if (pose === "hit") {
          next = t < 95 ? 16 : t < 180 ? 12 : 1; loop = t < 180;
        } else if (pose === "down") {
          next = t < 70 ? 17 : t < 165 ? 18 : 19; loop = t < 165;
        }
      }
      publish(next);
      if (loop) handle = requestAnimationFrame(tick);
    };
    const refresh = () => {
      cancelAnimationFrame(handle);window.clearTimeout(timer);delete el.dataset.hybridIdle;
      // Repaint neutral when preferences change even if the atlas cell itself
      // stayed the same (the previous idle frame may have been deformed).
      if(hybrid&&(pose==="idle"||pose==="ready")){
        lastFrame.current=pose==="ready"?1:0;
        paint(lastFrame.current);
        if(breathe&&!document.hidden&&!media.matches)timer=window.setTimeout(idle,105);
      }else tick(performance.now());
    };
    refresh();
    media.addEventListener?.("change", refresh);
    return () => { cancelAnimationFrame(handle); media.removeEventListener?.("change", refresh); };
  }, [pose, beat, duration, hybrid, breathe, strideMs, strides, directionTiming, hybrid?skin:undefined]);
  return <canvas ref={node} width={128} height={184} aria-hidden="true" data-unit-pose={pose} data-unit-skin={skin} data-facing={direction}
    data-unit-beat={beat} data-hybrid-skin={hybrid||undefined} className={`t-skinned-actor ${className ?? ""}`}
    style={style} />;
}
