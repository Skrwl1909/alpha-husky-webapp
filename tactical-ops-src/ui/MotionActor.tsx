import { useEffect, useState, type CSSProperties } from "react";
import type { CombatUnit } from "../combat/types";
import { deadRelayArt } from "./deadRelayArt";
import { unitVisualStyle } from "./unitVisual";

/** Pilot scope: horizontal STRIKE for base Alpha and melee Skirmisher.
 * Vertical headings, cosmetics and other actions retain their authored art.
 */
export const ATTACK_SHEETS = {
  alpha: {src:"/images/tactical_ops/unit_motion/v1/alpha-strike.webp", widthFactor:(947/470)*(512/400)},
  skirmisher: {src:"/images/tactical_ops/unit_motion/v1/skirmisher-strike.webp", widthFactor:(279/288)*(512/400)},
} as const;
export type AttackSheet = keyof typeof ATTACK_SHEETS;
const decoded = new Map<string, Promise<boolean>>();
function load(src: string): Promise<boolean> {
  if (!decoded.has(src)) decoded.set(src, new Promise(resolve => {
    const image = new Image();
    image.onload = () => image.decode().then(() => resolve(true), () => resolve(false));
    image.onerror = () => resolve(false);
    image.src = src;
  }));
  return decoded.get(src)!;
}
export function preloadAttackSheets(relit = false) {
  for (const sheet of Object.values(ATTACK_SHEETS)) void load(deadRelayArt(sheet.src, relit));
}

export function MotionActor({unit, className, src, fallback, sheet, mirrored=false, phase=37, poseScale=1, contactPose, contactPoseMirrored=false, contactPoseScale=1, sourceArchetype, contact=false, companionContact, presence=0, relit=false}: {
  unit:CombatUnit; className:string; src:string; fallback:string; presence?:number; relit?:boolean;
  sheet?:AttackSheet; mirrored?:boolean; phase?:37|42|49; poseScale?:number;
  contactPose?:string; contactPoseMirrored?:boolean; contactPoseScale?:number;
  sourceArchetype?:string; contact?:boolean; companionContact?:"front"|"left"|"back"|"right";
}) {
  const atlas = sheet ? ATTACK_SHEETS[sheet] : undefined;
  const [loadedSheet, setLoadedSheet] = useState<string>();
  const sheetSource = atlas ? deadRelayArt(atlas.src, relit) : undefined;
  const ready = !!sheetSource && (loadedSheet === sheetSource || loadedSheet === atlas?.src);
  const sprite = deadRelayArt(src, relit);
  const contactSprite = contactPose ? deadRelayArt(contactPose, relit) : undefined;
  const [readyContact, setReadyContact] = useState<string>();
  const canonicalPetSprite = unit.sprite?.replace(/^https:\/\/app\.alphahusky\.win(?=\/images\/pet_progression\/v1\/)/, "");
  const petAtlas = companionContact==="left"||companionContact==="right"
    ? canonicalPetSprite==="/images/pet_progression/v1/husky_alpha.webp"?"/images/pet_arena/motion-v2/husky_alpha-organic-q82-1.webp"
      : canonicalPetSprite==="/images/pet_progression/v1/icywolf_alpha.webp"?"/images/pet_arena/motion-v2/icywolf_alpha-shoulder-pilot-1.webp":undefined
    : undefined;
  const [petReady,setPetReady]=useState(false);
  const usePetAtlas=!!petAtlas&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches&&
    !document.querySelector("html.ah-perf-lite,body.ah-perf-lite");

  useEffect(() => {
    let active = true;
    if (contactPose && contactSprite) void (async () => {
      const path = await load(contactSprite) ? contactSprite
        : contactSprite !== contactPose && await load(contactPose) ? contactPose : undefined;
      if (active) setReadyContact(path);
    })();
    return () => { active = false; };
  },[contactPose,contactSprite]);
  const showContact = !!readyContact && (readyContact === contactSprite || readyContact === contactPose) && contact && !ready;
  useEffect(() => {
    let active=true;
    if (atlas && sheetSource) void (async () => {
      const path = await load(sheetSource) ? sheetSource
        : sheetSource !== atlas.src && await load(atlas.src) ? atlas.src : undefined;
      if (active) setLoadedSheet(path);
    })();
    return () => {active=false;};
  }, [atlas,sheetSource]);
  // The entire frame canvas is larger than the resting canvas. Articulated
  // limbs can extend outside the token without enlarging its body or hitbox.
  const style={...unitVisualStyle(unit, sheet ? 1 : poseScale, presence),
    "--sheet-width":`${(atlas?.widthFactor ?? 1)*100}%`,
    "--sheet-mirror":mirrored?-1:1,
  } as CSSProperties;
  return <div className={`${className} t-grounded-actor${ready ? " has-frames" : ""}`} style={style}
    data-motion-unit={unit.id} data-hound={sourceArchetype} data-living-pet-sheet={usePetAtlas&&petReady||undefined}
    data-unit-pose={sourceArchetype ? (contact ? "contact" : "windup") : undefined} data-sheet={ready ? sheet : undefined} aria-hidden="true">
    <img className={`t-motion-fallback${mirrored && !sheet ? " is-mirrored" : ""}`} src={sprite} alt="" draggable={false} style={showContact ? {visibility:"hidden"} : undefined}
      onError={e=>{
        const img=e.currentTarget, current=img.getAttribute("src");
        if (sprite!==src && current===sprite) { img.src=src; return; }
        if (current!==fallback) {img.classList.remove("is-mirrored");img.src=fallback;}
      }} />
    {showContact ? <img className="t-hound-contact-pose" alt="" draggable={false} src={readyContact}
      data-hound-key-pose={sourceArchetype} onError={()=>setReadyContact(undefined)}
      style={{width:`${contactPoseScale*100}%`,scale:contactPoseMirrored?"-1 1":undefined}}/> : null}
    {usePetAtlas?<span className="t-living-pet-contact" data-facing={companionContact} aria-hidden>
      <img src={petAtlas} alt="" draggable={false} onLoad={e=>setPetReady(e.currentTarget.naturalWidth===1920&&e.currentTarget.naturalHeight===1152)}
        onError={()=>setPetReady(false)}/>
    </span>:null}
    {ready ? <span className={`t-attack-frames t-contact-${phase}`} style={{backgroundImage:`url("${loadedSheet}")`}} /> : null}
  </div>;
}
