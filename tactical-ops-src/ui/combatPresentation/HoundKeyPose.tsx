import { useEffect, useState } from "react";

export type HoundKeyPose = "disruptor-pulse" | "courier-sprint";

const files: Record<HoundKeyPose, string> = {
  "disruptor-pulse": "/images/tactical_ops/hounds/motion/disruptor_pulse.webp",
  "courier-sprint": "/images/tactical_ops/hounds/motion/courier_sprint.webp",
};
const jobs = new Map<HoundKeyPose, Promise<boolean>>();
const decoded = new Set<HoundKeyPose>();
let compareOriginal = false;
/** Local A/B only; not a runtime flag or player-controlled asset selector. */
export function setHoundKeyPoseComparison(original: boolean) { compareOriginal = original; }
export function HoundKeyPoseLayer({src, kind, facing, onError}: {
  src: string; kind: HoundKeyPose; facing: "left" | "right"; onError: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  return <img src={src} className={`t-hound-keypose ${facing==="left"?"is-mirrored":""}${loaded?" is-ready":""}`}
    data-hound-extra-pose={kind} data-facing={facing} draggable={false} aria-hidden="true" alt=""
    onLoad={()=>setLoaded(true)} onError={onError} />;
}
export function useHoundKeyPose(wanted: HoundKeyPose | null) {
  const kind=compareOriginal ? null : wanted;
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!kind || decoded.has(kind)) return;
    let active = true;
    if (!jobs.has(kind)) jobs.set(kind, new Promise<boolean>(resolve => {
      const image = new Image();
      image.onerror = () => resolve(false);
      image.onload = async () => {
        try {
          await image.decode?.();
          if (image.naturalWidth !== 512 || image.naturalHeight !== (kind === "disruptor-pulse" ? 355 : 253)) {
            resolve(false);
            return;
          }
          decoded.add(kind);
          resolve(true);
        } catch { resolve(false); }
      };
      image.src = files[kind];
    }));
    void jobs.get(kind)?.then(ok => { if (ok && active) refresh(x => x + 1); });
    return () => { active = false; };
  }, [kind]);
  return kind && decoded.has(kind) ? files[kind] : null;
}
