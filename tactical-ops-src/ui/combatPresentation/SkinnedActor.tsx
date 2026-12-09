import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { CombatUnit } from "../../combat/types";
import type { PlayerIdentity } from "../../host/identity";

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
export function useBattleSkinArt(identity: Pick<PlayerIdentity,"equippedBattleSkinKey">): BattleSkin | null {
  const key = identity.equippedBattleSkinKey;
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

export function SkinnedActor({ skin, direction, pose, beat, duration, className, style }: {
  skin: BattleSkin; direction: Direction; pose: Pose; beat?: Beat; duration?: number;
  className?: string; style?: CSSProperties;
}) {
  const node = useRef<HTMLCanvasElement>(null);
  const lastFrame = useRef(-1);
  const currentDirection = useRef(direction);
  const paint = (frame: number) => {
    const el = node.current, image = atlases.get(skins[skin])?.get(currentDirection.current);
    const ctx = el?.getContext("2d");
    if (!el || !image || !ctx) return;
    ctx.clearRect(0, 0, 128, 184);
    ctx.drawImage(image, (frame % 5) * 128, Math.floor(frame / 5) * 184, 128, 184, 0, 0, 128, 184);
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
    if (lastFrame.current >= 0) paint(lastFrame.current);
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
    let handle = 0;
    const tick = (now: number) => {
      const t = Math.max(0, now - began), reduced = media.matches;
      let next = pose === "idle" ? 0 : 1, loop = false;
      if (!reduced) {
        if (pose === "stride") {
          next = 2 + Math.floor(t / 55) % 8; loop = true;
        } else if (pose === "strike" || pose === "rend") {
          const base = pose === "strike" ? 10 : 13;
          // The impact pose is gated by the same release as established hit FX.
          // No estimated timer can reveal contact before a confirmed event.
          const tail = Math.max(65, (duration ?? 540) * .24);
          next = beat === "windup" ? (t < 35 ? 1 : base) : (t < 76 ? base + 1 : t < tail ? base + 2 : 1);
          loop = beat === "windup" ? t < 35 : t < tail;
        } else if (pose === "hit") {
          next = t < 95 ? 16 : t < 180 ? 12 : 1; loop = t < 180;
        } else if (pose === "down") {
          next = t < 70 ? 17 : t < 165 ? 18 : 19; loop = t < 165;
        }
      }
      publish(next);
      if (loop) handle = requestAnimationFrame(tick);
    };
    const refresh = () => { cancelAnimationFrame(handle); tick(performance.now()); };
    refresh();
    media.addEventListener?.("change", refresh);
    return () => { cancelAnimationFrame(handle); media.removeEventListener?.("change", refresh); };
  }, [pose, beat, duration]);
  return <canvas ref={node} width={128} height={184} aria-hidden="true" data-unit-pose={pose} data-unit-skin={skin} data-facing={direction}
    data-unit-beat={beat} className={`t-skinned-actor ${className ?? ""}`}
    style={style} />;
}
