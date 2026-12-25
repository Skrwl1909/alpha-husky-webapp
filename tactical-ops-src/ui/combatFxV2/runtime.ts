/** Visual-only, lazy shared GSAP. Each mounted battle owns only its own
 * finite animation lanes. No shared/global timeline clearing. No hitbox transforms. */
import { noteTacticalFxV2Timeline } from "./flag";
type Gsap = {
  version:string;
  context:(cb:()=>void, root?:Element)=>{revert:()=>void};
  timeline:(opts?:unknown)=>any;
};
type W=Window & {
  gsap?:Gsap;
  AHLoadGSAP?:()=>Promise<Gsap|null>;
  __AH_GSAP_LOADER_READY_V1__?:Promise<boolean>;
};
const getWindow=()=>window as W;
export function currentGsap():Gsap|null {
  const g=getWindow().gsap;
  return g?.version==="3.15.1" && typeof g.context==="function" && typeof g.timeline==="function" ? g : null;
}
export async function loadTacticalGsap():Promise<Gsap|null> {
  if(currentGsap()) return currentGsap();
  const w=getWindow();
  try {
    if(!w.AHLoadGSAP){
      if(!w.__AH_GSAP_LOADER_READY_V1__) {
        w.__AH_GSAP_LOADER_READY_V1__=new Promise<boolean>((resolve)=>{
          const s=document.createElement("script");
          s.async=true;
          s.src="/js/ah_gsap_loader_v1.js";
          s.id="ah-gsap-loader-v1";
          let done=false;
          const finish=(ok:boolean)=>{
            if(done)return;done=true;clearTimeout(timeout);
            if(!ok){s.remove();delete w.__AH_GSAP_LOADER_READY_V1__;}
            resolve(ok);
          };
          s.onload=()=>finish(typeof w.AHLoadGSAP==="function");
          s.onerror=()=>finish(false);
          const timeout=window.setTimeout(()=>finish(false),12000);
          document.head.appendChild(s);
        });
      }
      if(!await w.__AH_GSAP_LOADER_READY_V1__)return null;
    }
    const g=await w.AHLoadGSAP?.();
    return g===currentGsap()?g??null:null;
  }catch{return null;}
}
type Ctx={revert:()=>void};
const roots=new WeakMap<HTMLElement,Map<string,Ctx>>();
function lane(root:HTMLElement, kind:string, configure:(tl:any)=>void) {
  const gsap=currentGsap();
  if(!gsap||!root.isConnected||document.hidden) return;
  let slots=roots.get(root);
  if(!slots){slots=new Map();roots.set(root,slots);}
  slots.get(kind)?.revert();
  slots.delete(kind);
  const ctx=gsap.context(()=>{
    const tl=gsap.timeline({defaults:{overwrite:"auto"}});
    configure(tl);
    // Completed context immediately releases owned inline styles and references.
    tl.eventCallback("onComplete",()=>{
      if(slots!.get(kind)!==ctx)return;
      slots!.delete(kind);
      ctx.revert();
    });
  },root);
  slots.set(kind,ctx);
  noteTacticalFxV2Timeline(kind,gsap.version);
}
export function killTacticalFxV2(root:HTMLElement):void {
  const slots=roots.get(root);
  if(slots){for(const ctx of slots.values()){try{ctx.revert();}catch{}} slots.clear();roots.delete(root);}
}
function visuals(token: Element | null): HTMLElement[] {
  if (!token) return [];
  return [...token.querySelectorAll<HTMLElement>("img.body, .t-skinned-actor, canvas.t-skinned-actor, .t-motion-fallback")]
    .filter(node=>node.offsetParent!==null||node.getClientRects().length>0);
}
export function playTurnFocus(root: HTMLElement, activeId: string | null): void {
  const token = activeId ? root.querySelector(`[data-visual-unit="${CSS.escape(activeId)}"]`) : null;
  const marker = token?.querySelector(".t-p2-active-marker");
  const ring = token?.querySelector(".t-ring");
  const strip = root.querySelector(".t-fx-initiative li.is-active");
  const targets=[marker,ring,strip].filter(Boolean);
  if(!targets.length)return;
  lane(root,"turn",tl=>{
    // Keep always-readable status/initiative labels; brighten the current actor.
    tl.fromTo(targets,{filter:"brightness(1)"},{filter:"brightness(1.45)",duration:.14,yoyo:true,repeat:1,ease:"power1.out"},0);
  });
}
export function playThreatTelegraph(root: HTMLElement):void {
  const nodes=root.querySelectorAll(".t-threat-tile-v2,.t-threat-source,.t-p2-threat-marker");
  if(!nodes.length)return;
  lane(root,"threat",tl=>{
    // Do not fade the telegraphed cells out, shift markers, or touch the field.
    tl.fromTo(nodes,{filter:"brightness(1)"},{filter:"brightness(1.55)",duration:.18,yoyo:true,repeat:1,stagger:.018,ease:"power1.out"},0);
  });
}
export function playAttackLunge(root:HTMLElement, attackerId:string|null):void {
  const bodies=visuals(attackerId?root.querySelector(`[data-visual-unit="${CSS.escape(attackerId)}"]`):null);
  if(!bodies.length)return;
  // Existing canonical choreography owns translation/scale. Add an anticipation
  // light cue on visible art only; never override movement paths/hitboxes.
  lane(root,"lunge",tl=>tl.fromTo(bodies,{filter:"brightness(1)"},{filter:"brightness(1.2)",duration:.12,yoyo:true,repeat:1},0));
}
export function playImpact(root:HTMLElement,targetId:string|null):void {
  const bodies=visuals(targetId?root.querySelector(`[data-visual-unit="${CSS.escape(targetId)}"]`):null);
  const mark=root.querySelector(".t-impact,.t-skill-mastery-impact,.t-confirmed-beat");
  if(!bodies.length&&!mark)return;
  // No field translation or persistent hit-stop class. Existing recoil remains.
  lane(root,"impact",tl=>{
    if(bodies.length)tl.fromTo(bodies,{filter:"brightness(1)"},{filter:"brightness(1.28)",duration:.085,yoyo:true,repeat:1},0);
    if(mark)tl.fromTo(mark,{filter:"brightness(1)"},{filter:"brightness(1.38)",duration:.1,yoyo:true,repeat:1},0);
  });
}
export function playFloatCallouts(root:HTMLElement):void {
  const nodes=root.querySelectorAll(".t-float,.t-consequence");
  if(!nodes.length)return;
  // Existing event lifetime and trajectory remain authoritative.
  lane(root,"float",tl=>tl.fromTo(nodes,{filter:"brightness(1)"},{filter:"brightness(1.35)",duration:.11,yoyo:true,repeat:1,stagger:.025},0));
}
export function playSkillImpact(root:HTMLElement):void {
  const nodes=root.querySelectorAll(".t-sprite-fx,.t-skill-cast,.t-living-directional,.t-skill-mastery-impact");
  if(!nodes.length)return;
  lane(root,"skill",tl=>tl.fromTo(nodes,{filter:"brightness(1)"},{filter:"brightness(1.25)",duration:.1,yoyo:true,repeat:1,stagger:.015},0));
}
