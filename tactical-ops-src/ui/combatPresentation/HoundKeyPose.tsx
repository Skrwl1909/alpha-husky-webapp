import { useEffect, useState } from "react";
import { deadRelayArt } from "../deadRelayArt";

export type HoundKeyPose = "disruptor-pulse" | "courier-sprint";

const files: Record<HoundKeyPose, string> = {
  "disruptor-pulse": "/images/tactical_ops/hounds/motion/disruptor_pulse.webp",
  "courier-sprint": "/images/tactical_ops/hounds/motion/courier_sprint.webp",
};
const jobs = new Map<string, Promise<string | null>>();
const decoded = new Map<string, string>();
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
export function useHoundKeyPose(wanted: HoundKeyPose | null, relit = false) {
  const kind=compareOriginal ? null : wanted;
  const source = kind ? deadRelayArt(files[kind], relit) : null;
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!kind || !source || decoded.has(source)) return;
    let active = true;
    function load(url: string) {
      return new Promise<boolean>(resolve => {
        const image = new Image();
        image.onerror = () => resolve(false);
        image.onload = async () => {
          try {
            await image.decode?.();
            resolve(image.naturalWidth === 512 &&
              image.naturalHeight === (kind === "disruptor-pulse" ? 355 : 253));
          } catch { resolve(false); }
        };
        image.src = url;
      });
    }
    if (!jobs.has(source)) jobs.set(source, (async () => {
      const fallback = files[kind];
      const path = await load(source) ? source
        : source !== fallback && await load(fallback) ? fallback : null;
      if (path) decoded.set(source, path);
      return path;
    })());
    void jobs.get(source)?.then(path => { if (path && active) refresh(x => x + 1); });
    return () => { active = false; };
  }, [kind,source]);
  return source ? decoded.get(source) ?? null : null;
}
