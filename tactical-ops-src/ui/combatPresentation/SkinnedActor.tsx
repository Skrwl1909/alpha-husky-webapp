import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { CombatUnit } from "../../combat/types";
import type { PlayerIdentity } from "../../host/identity";
import {anchoredBodySlices,hitBodyImpulse,hybridIdleSlices,hybridStrideCell} from "./tacticalPose";
import {characterAtlasUrl,characterFactoryPack,characterIdleAtlasUrl,characterPack,directions,type CharacterPack,type Direction,type Pose} from "./tacticalCharacterManifest";

type Beat = "windup" | "contact";
export type BattleSkin=Readonly<{key:string;pack:CharacterPack;images:AtlasSet;legacyRight?:HTMLImageElement;legacyDirectory?:string}>;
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
type AtlasId = string;
const jobs = new Map<AtlasId, Promise<AtlasSet | null>>();
const atlases = new Map<AtlasId, AtlasSet>();
async function decodeAtlas(pack:CharacterPack,url:string){
  const image = new Image();
  image.decoding = "async";
  const complete = new Promise<void>((resolve,reject) => {
    image.onload = () => resolve();
    image.onerror = reject;
  });
  image.src = url;
  await complete;
  if (image.naturalWidth !== pack.cell.width*pack.cell.columns || image.naturalHeight !== pack.cell.height*pack.cell.rows) throw Error("Unexpected tactical skin atlas");
  await image.decode?.();
  return image;
}
async function loadSkin(pack:CharacterPack):Promise<AtlasSet>{
  return new Map(await Promise.all(directions.map(async direction=>[
    direction,await decodeAtlas(pack,characterAtlasUrl(pack,direction)),
  ] as const)));
}

export function useBattleSkinArt(identity: Pick<PlayerIdentity,"equippedBattleSkinKey">,
  allowFactory=false, canPromote=true): BattleSkin | null {
  // Unknown or unresolved identity retains its previous directional art.
  // The existing authenticated identity resolver emits "default" explicitly.
  const key=identity.equippedBattleSkinKey;
  const pack=!qaOriginal?characterPack(key):null;
  const atlas=pack?.directory;
  const upgrade=pack&&allowFactory?characterFactoryPack(key):null;
  const [, render] = useState(0);
  const [loaded,setLoaded]=useState<BattleSkin|null>(null);
  const [active,setActive]=useState<BattleSkin|null>(null);
  useEffect(() => {
    if (!pack || !atlas || atlases.has(atlas) || !document.createElement("canvas").getContext("2d")) return;
    let alive = true;
    if (!jobs.has(atlas)) jobs.set(atlas, loadSkin(pack).then(set => {
      atlases.set(atlas, set);
      return set;
    }, () => null));
    void jobs.get(atlas)?.then(set => { if (alive && set) render(n => n + 1); });
    return () => { alive = false; };
  }, [atlas,pack]);
  useEffect(()=>{
    setLoaded(null); setActive(null);
    if(!upgrade||!key||!atlas||!document.createElement("canvas").getContext("2d"))return;
    let alive=true;
    // Keep using the previous same-skin set while the four new sheets decode.
    // Never install an incomplete set or reuse a pending set from another identity.
    void (jobs.get(atlas)??Promise.resolve(atlases.get(atlas)??null)).then(async(legacy)=>{
      const legacyRight=upgrade.preserveLegacyRightContact?legacy?.get("right"):undefined;
      if(!alive||upgrade.preserveLegacyRightContact&&!legacyRight)return;
      try {
        const images=upgrade.directory===atlas?legacy:await loadSkin(upgrade);
        if(!images)return;
        if(alive)setLoaded({key,pack:upgrade,images,legacyRight,legacyDirectory:legacyRight?atlas:undefined});
      }catch { /* verified legacy atlas still owns this actor */ }
    });
    return ()=>{alive=false;};
  },[upgrade,key,atlas]);
  useEffect(()=>{
    if(!canPromote || !loaded || loaded===active || loaded.key!==key || loaded.pack!==upgrade) return;
    // Longer than the accepted directional movement window. Any new action
    // cancels promotion; late image loads never reset a confirmed contact.
    const timer=window.setTimeout(()=>setActive(loaded),290);
    return ()=>window.clearTimeout(timer);
  },[active,canPromote,key,loaded,upgrade]);
  const old=atlas?atlases.get(atlas):undefined;
  const baseline=useMemo(()=>old&&key&&pack?{key,pack,images:old}:null,[old,key,pack]);
  return active?.key===key&&active?.pack===upgrade?active:baseline;
}

function useAuthoredIdle(pack:CharacterPack, direction:Direction, enabled:boolean){
  const url=enabled&&pack.idleMs?characterIdleAtlasUrl(pack,direction):null;
  const cache=useRef<{url:string;image:HTMLImageElement|null}|null>(null);
  const [ready,setReady]=useState<{url:string;image:HTMLImageElement|null}|null>(null);
  useEffect(()=>{
    if(!url)return;
    if(cache.current?.url===url){setReady(cache.current);return;}
    let alive=true;
    const id=window.setTimeout(()=>{
      void decodeAtlas(pack,url).catch(()=>null).then(image=>{
        if(!alive)return;const entry={url,image};cache.current=entry;setReady(entry);
      });
    },250);
    return ()=>{alive=false;window.clearTimeout(id);};
  },[pack,url]);
  return url&&ready?.url===url?ready.image:null;
}

// Teammate packs reuse the canvas renderer
// and frame timing without ever registering them as player skin keys.
const allyPacks = {
  cnc: { directory:"cnc_living_v1",cell:{width:128,height:184,columns:5,rows:4,footX:64,footY:179},poses:{idle:[0],ready:[0],hit:[16,0]} },
  cncLeftHit: { directory:"cnc_v3_left_hit",cell:{width:128,height:184,columns:2,rows:1,footX:64,footY:179},poses:{idle:[1],ready:[1],hit:[0,1]} },
  shadow: { directory:"shadow_living_v1",cell:{width:128,height:184,columns:5,rows:4,footX:64,footY:180},poses:{idle:[0],ready:[0],rend:[13,14,15]} },
  shadowBack: { directory:"shadow_living_v3_1_contact",cell:{width:128,height:184,columns:4,rows:1,footX:64,footY:180},poses:{ready:[3],rend:[0,1,2]} },
  shadowLeft: { directory:"shadow_living_v3",cell:{width:128,height:184,columns:5,rows:4,footX:64,footY:180},poses:{idle:[0],ready:[0],rend:[13,14,15]} },
} as const satisfies Record<string,CharacterPack>;
type AllyAtlas = keyof typeof allyPacks;
export function tacticalAllyAtlas(unit: CombatUnit):AllyAtlas|undefined {
  if(unit.team!=="ally")return;
  if(unit.defId==="ally-02"&&unit.sprite==="/images/tactical_ops/cnc_map_unit.webp")return "cnc";
  if(unit.defId==="ally-03"&&unit.sprite==="/images/tactical_ops/ally03.png")return "shadow";
}
export function lateralAllyFacing(from:{c:number;r:number},to?:{c:number;r:number}):"left"|"right"|undefined {
  if(!to||to.r!==from.r||to.c===from.c)return;
  return to.c<from.c?"left":"right";
}
export function useAllyFactoryAtlas(key:AllyAtlas|undefined, quiet:boolean){
  const [,refresh]=useState(0);
  const [armed,setArmed]=useState<AllyAtlas>();
  const pack=key?allyPacks[key]:null;
  const direction=key==="shadowLeft"||key==="cncLeftHit"?"left":key==="shadowBack"?"back":"front";
  useEffect(()=>{
    if(!pack||atlases.has(pack.directory))return;
    let live=true;
    if(!jobs.has(pack.directory)){
      jobs.set(pack.directory,(async()=>{
        if(!document.createElement("canvas").getContext("2d"))return null;
        const img=await decodeAtlas(pack,characterAtlasUrl(pack,direction));
        const set:AtlasSet=new Map([[direction,img]]);
        atlases.set(pack.directory,set);return set;
      })().catch(()=>null));
    }
    void jobs.get(pack.directory)?.then(result=>{if(result&&live)refresh(n=>n+1);});
    return()=>{live=false;};
  },[pack,direction]);
  const ready=!!pack&&atlases.has(pack.directory);
  useLayoutEffect(()=>{if(!key||quiet)setArmed(quiet&&ready?key:undefined);},[key,ready,quiet]);
  const images=pack?atlases.get(pack.directory):undefined;
  return useMemo<BattleSkin|null>(()=>key&&key===armed&&pack&&images?{key:key==="cncLeftHit"?"cnc":key==="shadowLeft"||key==="shadowBack"?"shadow":key,pack,images}:null,[key,armed,pack,images]);
}

export function SkinnedActor({ skin, direction, pose, beat, duration, className, style, hybrid=false, breathe=false, strideMs=0, strides=1, grounded=false, reactionX=0, reactionY=0, attackX=0, downStartMs=0 }: {
  skin: BattleSkin; direction: Direction; pose: Pose; beat?: Beat; duration?: number;
  className?: string; style?: CSSProperties;
  hybrid?:boolean; breathe?:boolean; strideMs?:number; strides?:number;
  grounded?:boolean;reactionX?:number;reactionY?:number;attackX?:number;downStartMs?:number;
}) {
  const node = useRef<HTMLCanvasElement>(null);
  const lastFrame = useRef(-1);
  const currentDirection = useRef(direction);
  const directionTiming = hybrid && pose!=="stride" ? direction : undefined;
  const {pack,images}=skin;
  const idleImage=useAuthoredIdle(pack,direction,hybrid&&breathe&&pose==="idle");
  const authoredSwing=pose==="strike"||pose==="rend"
    ?!!pack?.authored?.[direction]?.[pack.poses[pose]?.[1]??-1]:false;
  const plantedContact=hybrid&&grounded&&
    (pose==="hit"&&(!!reactionX||!!reactionY)||authoredSwing&&!!attackX);
  const paint = (frame:number,breathPhase?:number,impulse?:{x:number;y:number},authoredIdle?:HTMLImageElement) => {
    // Keep the accepted human-authored right attack/recoil on Default. The
    // first Factory sheet improved gait & defeat, but softened these poses.
    const oldRight=skin.legacyRight&&currentDirection.current==="right"&&
      (pose==="strike"||pose==="rend"||pose==="hit")&&frame!==(pack.poses.ready?.[0]??1);
    const el=node.current,image=authoredIdle??(oldRight?skin.legacyRight:images.get(currentDirection.current));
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
    el.dataset.unitFrameAtlas=oldRight?skin.legacyDirectory??pack.directory:pack.directory;
    const keypose=authoredIdle?undefined:pack.authored?.[currentDirection.current]?.[frame];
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
    lastFrame.current=-1;
    const publish = (frame:number,impulse?:{x:number;y:number}) => {
      if(lastFrame.current===frame&&!impulse&&!wasImpulsed)return;
      paint(frame,undefined,impulse);
      wasImpulsed=!!impulse;
      lastFrame.current=frame;
    };
    const began = performance.now()-(pose==="down"?Math.max(0,Math.min(70,downStartMs)):0);
    let handle=0,timer=0,idleFrame=0,disposed=false;
    const ready=pack.poses.ready?.[0]??pack.poses.idle?.[0]??0;
    const rest=()=>pose==="idle"?pack.poses.idle?.[0]??ready:ready;
    const idle=()=>{
      if(disposed||document.hidden||media.matches)return;
      ++idleFrame;
      const next=idleImage?idleFrame%(pack.cell.columns*pack.cell.rows):idleFrame%32;
      if(idleImage)paint(next,undefined,undefined,idleImage);
      else paint(rest(),next/32);
      el.dataset.hybridIdle=String(next);
      if(idleImage)el.dataset.authoredIdle=String(next);
      timer=window.setTimeout(idle,idleImage?pack.idleMs??167:105);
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
      cancelAnimationFrame(handle);window.clearTimeout(timer);delete el.dataset.hybridIdle;delete el.dataset.authoredIdle;
      // Repaint neutral when preferences change even if the atlas cell itself
      // stayed the same (the previous idle frame may have been deformed).
      if(hybrid&&(pose==="idle"||pose==="ready")){
        lastFrame.current=rest();
        paint(lastFrame.current);
        if(breathe&&!document.hidden&&!media.matches)timer=window.setTimeout(idle,idleImage?pack.idleMs??167:105);
      }else tick(performance.now());
    };
    refresh();
    media.addEventListener?.("change", refresh);
    return () => {
      disposed=true;
      cancelAnimationFrame(handle);window.clearTimeout(timer);
      delete el.dataset.hybridIdle;delete el.dataset.authoredIdle;
      media.removeEventListener?.("change",refresh);
    };
  }, [pose, beat, duration, hybrid, breathe, strideMs, strides, directionTiming, skin, pack, idleImage, plantedContact, reactionX, reactionY, attackX,downStartMs]);
  return <canvas ref={node} width={pack?.cell.width??128} height={pack?.cell.height??184} aria-hidden="true" data-unit-pose={pose} data-unit-skin={skin.key} data-unit-atlas={pack.directory} data-facing={direction}
    data-unit-beat={beat} data-grounded-contact={plantedContact||undefined} data-hybrid-skin={hybrid||undefined} className={`t-skinned-actor ${className ?? ""}`}
    style={style} />;
}
