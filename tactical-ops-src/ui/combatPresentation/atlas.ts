import type { RC4Clip } from "./observer";
// Select only runtime geometry; the full authored manifest remains available to QA.
import { cellWidth, cellHeight, directions, groundAnchor } from "./rc4AtlasManifest.json";

export const rc4GroundTransform = `translate(${-groundAnchor[0]*100}%,${-groundAnchor[1]*100}%)`;
export const rc4GroundOrigin = `${groundAnchor[0]*100}% ${groundAnchor[1]*100}%`;

const root="/images/tactical_ops/combat_presentation_rc4/";
export const RC4_ATLAS = {
  "alpha-strike":{columns:7,contact:3},
  "alpha-rend":{columns:7,contact:3},
  "hound-bulwark-hit":{columns:5,contact:0},
  "hound-bulwark-down":{columns:6,contact:0},
} satisfies Record<RC4Clip,{columns:number;contact:number}>;
export const rc4Path=(clip:RC4Clip)=>root+clip+".webp";
// Deployment without the separate art package must not request absent files.
let optionalArtEnabled = true;
export function disableOptionalCombatArt() { optionalArtEnabled = false; }
const cache=new Map<RC4Clip,Promise<boolean>>();
const ready=new Set<RC4Clip>();
export const isCombatClipReady=(clip:RC4Clip)=>ready.has(clip);

export async function preloadCombatPresentationAssets():Promise<void> {
  if(!optionalArtEnabled||typeof Image==="undefined"||typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  for(const clip of Object.keys(RC4_ATLAS) as RC4Clip[]){
    if(cache.has(clip))continue;
    const image=new Image();
    const expected=RC4_ATLAS[clip];
    const promise=new Promise<boolean>(resolve=>{
      image.onload=()=>{
        if(image.naturalWidth!==cellWidth*expected.columns||image.naturalHeight!==cellHeight*directions.length){resolve(false);return;}
        const ok=()=>{ready.add(clip);resolve(true);};
        if(typeof image.decode==="function") image.decode().then(ok,()=>resolve(false));
        else ok();
      };
      image.onerror=()=>resolve(false);
      image.src=rc4Path(clip);
    });
    cache.set(clip,promise);
  }
  await Promise.all(cache.values());
}
