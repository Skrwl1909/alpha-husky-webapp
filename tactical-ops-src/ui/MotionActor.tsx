import { useEffect, useState, type CSSProperties } from "react";
import type { CombatUnit } from "../combat/types";
import { deadRelayArt } from "./deadRelayArt";
import { unitVisualStyle } from "./unitVisual";

/** Horizontal contact sheets. Legacy Alpha and Skirmisher selection is
 * unchanged; the new Hound sheets require decoded art and confirmed contact.
 */
export const ATTACK_SHEETS = {
  alpha: {src:"/images/tactical_ops/unit_motion/v1/alpha-strike.webp", widthFactor:(947/470)*(512/400)},
  skirmisher: {src:"/images/tactical_ops/unit_motion/v1/skirmisher-strike.webp", widthFactor:(279/288)*(512/400)},
  bulwark: {src:"/images/tactical_ops/unit_motion/v1/bulwark-strike.webp", widthFactor:(262/288)*(512/400)},
  courier: {src:"/images/tactical_ops/unit_motion/v1/courier-strike.webp", widthFactor:(271/288)*(512/400)},
  "skirmisher-maul": {src:"/images/tactical_ops/unit_motion/v1/skirmisher-maul.webp", widthFactor:(251/288)*(512/400)},
} as const;
type HoundStrikeSheet = "bulwark" | "courier" | "skirmisher-maul";
export type AttackSheet = keyof typeof ATTACK_SHEETS;
const decoded = new Map<string, Promise<boolean>>();
const readyHoundSheets = new Set<string>();
function load(src: string, expectedSize?: readonly [number,number]): Promise<boolean> {
  if (!decoded.has(src)) decoded.set(src, new Promise(resolve => {
    const image = new Image();
    image.onload = () => image.decode().then(() => {
      const matched=!expectedSize || (image.naturalWidth===expectedSize[0] && image.naturalHeight===expectedSize[1]);
      if (matched && expectedSize) readyHoundSheets.add(src);
      resolve(matched);
    }, () => resolve(false));
    image.onerror = () => resolve(false);
    image.src = src;
  }));
  return decoded.get(src)!;
}
export function preloadAttackSheets(relit = false) {
  for (const sheet of [ATTACK_SHEETS.alpha,ATTACK_SHEETS.skirmisher]) void load(deadRelayArt(sheet.src, relit));
}

function houndStrikeSheet(unit: CombatUnit): HoundStrikeSheet | undefined {
  return unit.team==="enemy" && unit.role==="hostile" && !unit.defeated
    ? unit.archetype==="BULWARK" ? "bulwark" : unit.archetype==="COURIER" ? "courier" : unit.archetype==="SKIRMISHER" ? "skirmisher-maul" : undefined
    : undefined;
}
export function preloadHoundStrikeSheets(units: readonly CombatUnit[]) {
  for (const unit of units) {
    const key=houndStrikeSheet(unit);
    if(key) void load(ATTACK_SHEETS[key].src,[1280,640]);
  }
}
export function confirmedHoundStrikeSheet(unit:CombatUnit, action:"strike"|"maul"|undefined, facing:string):HoundStrikeSheet|undefined {
  const key=facing==="left" || facing==="right" ? houndStrikeSheet(unit) : undefined;
  if (!key || action!==(key==="skirmisher-maul"?"maul":"strike")) return undefined;
  return key && readyHoundSheets.has(ATTACK_SHEETS[key].src) ? key : undefined;
}

export function MotionActor({unit, className, src, fallback, fallback2, sheet, mirrored=false, phase=37, poseScale=1, contactPose, contactPoseMirrored=false, contactPoseScale=1, sourceArchetype, contact=false, companionContact, presence=0, relit=false}: {
  unit:CombatUnit; className:string; src:string; fallback:string; fallback2?:string; presence?:number; relit?:boolean;
  sheet?:AttackSheet; mirrored?:boolean; phase?:37|42|49; poseScale?:number;
  contactPose?:string; contactPoseMirrored?:boolean; contactPoseScale?:number;
  sourceArchetype?:string; contact?:boolean; companionContact?:"front"|"left"|"back"|"right";
}) {
  const atlas = sheet ? ATTACK_SHEETS[sheet] : undefined;
  const fixedHoundSheet=!!sheet&&sheet!=="alpha"&&sheet!=="skirmisher";
  const [loadedSheet, setLoadedSheet] = useState<string|undefined>(()=>
    fixedHoundSheet ? atlas?.src : undefined);
  const sheetSource = atlas ? fixedHoundSheet ? atlas.src : deadRelayArt(atlas.src, relit) : undefined;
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
    if (atlas && sheetSource && !fixedHoundSheet) void (async () => {
      const path = await load(sheetSource) ? sheetSource
        : sheetSource !== atlas.src && await load(atlas.src) ? atlas.src : undefined;
      if (active) setLoadedSheet(path);
    })();
    return () => {active=false;};
  }, [atlas,sheetSource,fixedHoundSheet]);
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
        if (current!==fallback && current!==fallback2) {img.classList.remove("is-mirrored");img.src=fallback;}
        else if (fallback2 && current!==fallback2) {img.classList.remove("is-mirrored");img.src=fallback2;}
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
