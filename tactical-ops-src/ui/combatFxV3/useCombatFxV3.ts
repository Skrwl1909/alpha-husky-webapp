import {useEffect,useState,type RefObject} from "react";
import type {BattleState,CombatUnit} from "../../combat/types";
import {fieldPercent} from "../../combat/movement";
import {acceptFreshCombatV3Receipt,confirmedEnemyDefeats,subscribeCombatV3,type CombatV3Receipt} from "./receipt";

type Quality="standard"|"low"|"reduced"|"static";
type Pose={dx:number;dy:number;rot:number;sx:number;sy:number;alpha?:number;flash?:number;front?:boolean;attackPose?:boolean;moving?:boolean;ghosts?:{dx:number;dy:number;alpha:number}[];dissolve?:{mode:string;progress:number;done:boolean}};
type StageAnchor={x:number;y:number;w:number;h:number};
type Source=HTMLImageElement|HTMLCanvasElement;
type Presenter={VERSION:string;playFrame:(input:{frame:CombatV3Receipt;normalized?:unknown})=>number;update:(dt:number)=>void;draw:(ctx:CanvasRenderingContext2D,view:{w:number;h:number})=>void;getPose:(id:string,u:CombatUnit,t:number)=>Pose;dissolveSprite:(id:string,img:Source,flip:boolean)=>HTMLCanvasElement|null; getStats:()=>Record<string,unknown>;clear:()=>void;destroy:()=>void;isPaused:()=>boolean;};
type Api={VERSION:string;readFlag:(search?:string)=>boolean;detectQuality:()=>Quality;create:(o:unknown)=>Presenter};
type Globals=Window&{AHCombatPresentationV3?:Api;AHCombatEventContractV3?:{VERSION:string;normalizeFrame:(f:CombatV3Receipt)=>{cues:{cue:string;targetId?:string}[];actorId:string|null;skillId:string|null}};AHCombatFxRegistryV3?:{VERSION:string};AHTacticalUnitAnimatorV3?:{VERSION:string};__AH_COMBAT_FX_V3_STATS__?:Record<string,unknown>};
const runtimePaths=["combat-event-contract-v3.js","combat-fx-registry-v3.js","tactical-unit-animator-v3.js","combat-presentation-v3.js"];
const path="/js/combat_v3/";
const buildTag="3.1.0-grounded-field1-universal-move1";
let loadJob:Promise<Api|null>|null=null;
export function combatV3Requested(search:string) {
  try {const requested=new URLSearchParams(search).get("combatV3");return requested===null||requested==="1";} catch{return false;}
}
function loadRuntime():Promise<Api|null> {
  if(loadJob)return loadJob;
  const w=window as Globals;
  loadJob=(async()=>{
    for(const file of runtimePaths)await new Promise<void>((resolve,reject)=>{
      const script=document.createElement("script");script.src=path+file+"?v="+buildTag;script.async=false;
      script.onload=()=>resolve();script.onerror=()=>{script.remove();reject(new Error("V3 script"));};
      document.head.append(script);
    });
    const api=w.AHCombatPresentationV3;
    return api?.VERSION==="3.1.0"&&w.AHCombatEventContractV3?.VERSION==="3.0.0"&&
      w.AHCombatFxRegistryV3?.VERSION==="3.0.0"&&w.AHTacticalUnitAnimatorV3?.VERSION==="3.1.0"?api:null;
  })().catch(()=>null);
  return loadJob;
}
function resolveQuality(api:Api):Quality{
  if(matchMedia("(forced-colors: active)").matches)return "static";
  const mode=api.detectQuality();
  // Optional local inspection cap only; never override reduced/Save-Data or quality budgets.
  const requested=new URLSearchParams(location.search).get("combatV3Quality");
  if(mode==="reduced")return "static";
  if(requested==="static"||requested==="reduced")return "static";
  if(requested==="low")return "low";
  return mode;
}
const CSS=`
#tacticalOpsRoot .t-battle[data-tactical-fx-v3="standard"] .t-fx-v3-layer,
#tacticalOpsRoot .t-battle[data-tactical-fx-v3="low"] .t-fx-v3-layer {
  position:absolute;inset:0;width:100%;height:100%;z-index:30;pointer-events:none!important;
}
#tacticalOpsRoot .t-battle[data-ah-v3-frame] .t-token {transition:none!important;}
#tacticalOpsRoot .t-battle[data-ah-v3-frame] .t-token :is(img.body,.t-skinned-actor) {animation:none!important;transition:none!important;}
#tacticalOpsRoot .t-battle[data-ah-v3-frame] .t-token:not(.defeated).travel-ghost :is(img.body,.t-skinned-actor) {visibility:visible!important;}
#tacticalOpsRoot .t-battle[data-ah-v3-frame] :is(.t-hostile-scene,.t-choreo-travel,.t-skill-cast,.t-sprite-fx,.t-master-fx,.t-impact,.t-confirmed-beat,.t-feel-contact) {visibility:hidden!important;}
/* Keep authority HUD, cues, reticles, route/target overlays, consequences and
   touch hit regions. Canvas adds only cosmetic beats, never interactive DOM. */
#tacticalOpsRoot .t-battle[data-ah-v3-frame] .t-token[data-ah-v3-front] {z-index:31!important;}
#tacticalOpsRoot .t-battle[data-ah-v3-frame] .t-token [data-ah-v3-motion] {
  translate:var(--ah-v3-dx,0px) var(--ah-v3-dy,0px)!important;
  rotate:var(--ah-v3-rot,0rad)!important;
  scale:var(--ah-v3-sx,1) var(--ah-v3-sy,1)!important;
  transform-origin:50% 98%!important;
}
#tacticalOpsRoot .t-battle[data-ah-v3-frame] .t-token [data-ah-v3-hidden] {visibility:hidden!important;}
`;
const props=["--ah-v3-dx","--ah-v3-dy","--ah-v3-rot","--ah-v3-sx","--ah-v3-sy"];
type Body={node:Source;token:HTMLElement;mirror:boolean;w:number;h:number};
function source(token:HTMLElement):Source|null {
  // Preserve exact canonical equipped directional canvas when available.
  const nodes=[...token.querySelectorAll<Source>(":scope > canvas.t-skinned-actor,:scope > img.body")];
  const ready=nodes.filter(n=>n instanceof HTMLImageElement?n.complete&&n.naturalWidth>0:
    n instanceof HTMLCanvasElement&&n.width>0&&n.height>0&&n.hasAttribute("data-unit-frame"));
  return ready.find(n=>n instanceof HTMLCanvasElement)??ready[0]??null;
}
function setMotion(body:Body,p:Pose) {
  const el=body.node;
  const sx=(body.mirror?-1:1)*p.sx;
  el.dataset.ahV3Motion="";
  el.style.setProperty(props[0],p.dx+"px");el.style.setProperty(props[1],p.dy+"px");
  el.style.setProperty(props[2],p.rot+"rad");el.style.setProperty(props[3],String(sx));
  el.style.setProperty(props[4],String(p.sy));
  if(p.front)body.token.dataset.ahV3Front="";else delete body.token.dataset.ahV3Front;
}
function clearMotion(body:Body) {
  delete body.node.dataset.ahV3Motion;delete body.node.dataset.ahV3Hidden;
  delete body.token.dataset.ahV3Front;for(const p of props)body.node.style.removeProperty(p);
}
function drawBody(ctx:CanvasRenderingContext2D,body:Body,anchor:StageAnchor,src:CanvasImageSource,pose:Partial<Pose>,alpha=1,mirror=body.mirror,ghost=false) {
  ctx.save();ctx.translate(anchor.x+(pose.dx||0),anchor.y+(pose.dy||0));
  ctx.rotate(pose.rot||0);ctx.scale((mirror?-1:1)*(pose.sx??1),pose.sy??1);
  ctx.globalAlpha=alpha;
  if(ghost)ctx.filter="brightness(1.6) sepia(1) hue-rotate(120deg) saturate(2.2)";
  ctx.drawImage(src,-body.w/2,-body.h,body.w,body.h);ctx.restore();
}

/** Real DOM board remains authoritative. Adapt only canonical projected feet,
 * live source sprites and V3 paint layer; all actions/HP/settlement stay in store. */
export function useCombatFxV3(eligible:boolean,runId:string|null|undefined,
  fieldRef:RefObject<HTMLDivElement|null>,rootRef:RefObject<HTMLDivElement|null>,initial:BattleState) {
  const [active,setActive]=useState<Quality|"off">("off");
  useEffect(()=>{
    if(!eligible||!runId||!combatV3Requested(window.location.search)||!fieldRef.current||!rootRef.current) {setActive("off");return;}
    let closed=false;
    const field=fieldRef.current,root=rootRef.current,w=window as Globals;
    const canvas=document.createElement("canvas");canvas.className="t-fx-v3-layer";canvas.hidden=true;Object.assign(canvas.style,{position:"absolute",inset:"0",width:"100%",height:"100%",pointerEvents:"none",zIndex:"30"});canvas.setAttribute("aria-hidden","true");
    const ctx=canvas.getContext("2d");
    if(!ctx)return;
    // Don't attach a render layer or any observer when assets or mode fail closed.
    let cleanup=()=>{};
    void loadRuntime().then(api=>{
      if(closed||!api||!field.isConnected)return;
      let quality=resolveQuality(api);
      let width=field.clientWidth,height=field.clientHeight,dpr=1,state=initial,raf=0,at=0;
      const groundParams=new URLSearchParams(location.search);
      const groundedMove=groundParams.get("combatGroundedMove")!=="0",groundTrace=groundParams.get("combatGroundTrace")==="1";
      let presenter:Presenter|null=null,last:Pick<CombatV3Receipt,"revision"|"frameIndex">|null=null;
      const bodies=new Map<string,Body>(), known=new Map<string,CombatUnit>();
      const ko=new Set<string>(),koSeen=new Set<string>();
      let sequenceStarted=0,armed=false,received=0,rejected=0,dissolved=0,hidden=document.hidden;
      const style=document.createElement("style");style.textContent=CSS;style.dataset.ahCombatV3="";
      document.head.append(style);field.append(canvas);
      const defaultAttack=new Image();
      defaultAttack.decoding="async";
      // Only canonical default Alpha may use the accepted authored strike asset.
      defaultAttack.src="/assets/combat_v3/alpha_attack.webp?v="+buildTag;
      let fieldW=0,fieldH=0;
      const tile=(c:number,r:number)=>{const p=fieldPercent(c,r);return{x:p.x*width/100,y:p.y*height/100};};
      const unit=(id:string)=>state.units.find(u=>u.id===id)??known.get(id);
      const anchor=(id:string):StageAnchor|null=>{
        const u=unit(id);if(!u)return null;
        const pos=tile(u.c,u.r),b=bodies.get(id);
        return {...pos,w:b?.w??Math.max(20,width*.10),h:b?.h??Math.max(32,height*.10)};
      };
      const stage={anchor,unit,tile,objectiveAnchor:()=>{
        const o=state.objective;
        const marker=o?.type==="INTERCEPT"?o.exit:o?.type==="HOLD"||o?.type==="RECOVER"?o.terminal:null;
        return marker?tile(marker.c,marker.r):null;
      }};
      // Persistent status markers remain the authoritative DOM status chips.
      // Not passing unitsForStatus prevents a competing canvas status HUD.
      const publish=()=>{
        w.__AH_COMBAT_FX_V3_STATS__={requested:true,quality,received,rejected,dissolved,raf:!!raf,active:!!presenter&&armed,
          ...(presenter?.getStats()??{})};
      };
      function clearScene() {
        presenter?.clear();ko.clear();koSeen.clear();
        for(const b of bodies.values())clearMotion(b);bodies.clear();
        delete root.dataset.ahV3Frame;ctx!.clearRect(0,0,canvas.width,canvas.height);
        armed=false;
      }
      function resetPresenter(){
        clearScene();presenter?.destroy();presenter=null;
        if(quality==="standard"||quality==="low"){
          presenter=api!.create({stage,quality,enabled:true,groundedMove,groundTrace});canvas.hidden=false;root.dataset.tacticalFxV3=quality;setActive(quality);
        }else{canvas.hidden=true;delete root.dataset.tacticalFxV3;setActive("off");}
        publish();
      }
      function measure() {
        width=field.clientWidth;height=field.clientHeight;if(!width||!height)return false;
        const resolution=quality==="low"?1:Math.min(1.5,window.devicePixelRatio||1);
        if(width!==fieldW||height!==fieldH||dpr!==resolution){
          fieldW=width;fieldH=height;dpr=resolution;
          canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
        }
        return true;
      }
      function refreshBodies(){
        const keep=new Set<string>();
        for(const token of field.querySelectorAll<HTMLElement>(".t-token[data-visual-unit]")){
          const id=token.dataset.visualUnit!;keep.add(id);
          const node=source(token);if(!node)continue;
          const old=bodies.get(id);
          if(old?.node===node){
            // Need only canonical untransformed dimensions during idle; never
            // derive tile coordinates from an animated DOM sprite.
            continue;
          }
          if(old)clearMotion(old);
          const r=node.getBoundingClientRect();if(r.width<1||r.height<1)continue;
          const computed=getComputedStyle(node);
          const mirror=computed.scale.startsWith("-")||node.classList.contains("is-mirrored");
          bodies.set(id,{node,token,mirror,w:r.width,h:r.height});
        }
        for(const [id,b] of bodies)if(!keep.has(id)&&!ko.has(id)){clearMotion(b);bodies.delete(id);}
      }
      const fail=()=>{clearScene();presenter?.destroy();presenter=null;canvas.hidden=true;delete root.dataset.tacticalFxV3;setActive("off");cancelAnimationFrame(raf);raf=0;publish();};
      function tick(t:number){
        raf=0;if(closed||hidden||!presenter)return;
        try{
          const dt=at?Math.max(0,t-at):16.7;at=t;
          if(!measure()){raf=requestAnimationFrame(tick);return;}
          refreshBodies();presenter.update(dt);
          ctx!.setTransform(dpr,0,0,dpr,0,0);ctx!.clearRect(0,0,width,height);
          // Only replace existing cosmetics for an accepted frame. Once all V3
          // sequences finish, restore the shipped body/presentation immediately.
          if(armed){
            for(const [id,b] of bodies){
              const u=unit(id);if(!u)continue;
              const pose=presenter.getPose(id,u,t);
              delete b.node.dataset.ahV3Hidden;
              if(u.defeated){
                if(ko.has(id)&&!koSeen.has(id)&&!pose.dissolve&&t-sequenceStarted<650){const a=anchor(id);if(a)drawBody(ctx!,b,a,b.node,pose,1,b.mirror);}
                if(ko.has(id)&&pose.dissolve?.mode==="defeat"&&!pose.dissolve.done){
                  const a=anchor(id);
                  if(a){
                    const scratch=presenter.dissolveSprite(id,b.node,false);
                    drawBody(ctx!,b,a,scratch??b.node,pose,1,b.mirror);
                    if(scratch&&!koSeen.has(id)){koSeen.add(id);dissolved++;}
                  }
                }
                clearMotion(b);continue;
              }
              setMotion(b,pose);
              const a=anchor(id);
              if(!a)continue;
              if(pose.ghosts)for(const ghost of pose.ghosts)drawBody(ctx!,b,a,b.node,{dx:ghost.dx,dy:ghost.dy},ghost.alpha,b.mirror,true);
              const canonicalAlpha=u.id==="alpha"&&b.token.dataset.ahV3DefaultAlpha==="true";
              if(pose.attackPose&&canonicalAlpha&&defaultAttack.complete&&defaultAttack.naturalWidth){
                b.node.dataset.ahV3Hidden="";
                drawBody(ctx!,b,a,defaultAttack,pose,pose.alpha??1,false);
              }
            }
            presenter.draw(ctx!,{w:width,h:height});
            const stats=presenter.getStats();
            // Preserve the visual tail where the real screen remains mounted.
            if(Number(stats.activeSequences)===0&&Number(stats.activeFx)===0&&t-sequenceStarted>180){
              clearScene();ctx!.setTransform(dpr,0,0,dpr,0,0);
            }
          }
          if(armed)raf=requestAnimationFrame(tick);publish();
        }catch{fail();}
      }
      function start(){if(!hidden&&presenter&&armed&&!raf){at=0;raf=requestAnimationFrame(tick);}}
      function suspend(){hidden=true;cancelAnimationFrame(raf);raf=0;at=0;clearScene();publish();}
      function resume(){hidden=document.hidden;if(!hidden){start();publish();}}
      resetPresenter();measure();refreshBodies();start();
      const unsubscribe=subscribeCombatV3(runId,frame=>{
        if(!presenter||hidden||!acceptFreshCombatV3Receipt(frame,last,runId)){rejected++;publish();return;}
        last={revision:frame.revision,frameIndex:frame.frameIndex};
        // Snapshot-only, immutable source. The accepted frame is not modified.
        state=frame.after;for(const u of [...frame.before.units,...frame.after.units])known.set(u.id,u);
        while(known.size>64)known.delete(known.keys().next().value!);
        for(const id of confirmedEnemyDefeats(frame))ko.add(id);
        refreshBodies();
        try{
          const contract=w.AHCombatEventContractV3!;
          const normalized=contract.normalizeFrame(frame);
          // Untrusted extension points & uncorroborated KO cues never reach V3.
          normalized.cues=normalized.cues.filter(c=>c.cue!=="unit_defeat"||
            !!frame.before.units.find(u=>u.id===c.targetId&&!u.defeated&&u.hp>0)&&
            !!frame.after.units.find(u=>u.id===c.targetId&&u.defeated&&u.hp===0));
          if(!normalized.cues.length)return;
          const duration=presenter.playFrame({frame,normalized});
          if(!Number.isFinite(duration)||duration<=0)return;
          received++;armed=true;sequenceStarted=performance.now();root.dataset.ahV3Frame="";
          publish();start();
        }catch{fail();}
      });
      const visibility=()=>{document.hidden?suspend():resume();};
      const refreshPolicy=()=>{
        const next=resolveQuality(api);
        if(next===quality)return;quality=next;
        cancelAnimationFrame(raf);raf=0;resetPresenter();start();
      };
      const resize=()=>{clearScene();measure();};
      const media=matchMedia("(prefers-reduced-motion: reduce)"),colors=matchMedia("(forced-colors: active)");
      const perfObserver=new MutationObserver(refreshPolicy);
      perfObserver.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
      perfObserver.observe(document.body,{attributes:true,attributeFilter:["class"]});
      const connection=(navigator as Navigator&{connection?:EventTarget}).connection;
      media.addEventListener?.("change",refreshPolicy);colors.addEventListener?.("change",refreshPolicy);connection?.addEventListener("change",refreshPolicy);
      window.addEventListener("resize",resize);document.addEventListener("visibilitychange",visibility);
      window.addEventListener("pagehide",suspend);window.addEventListener("pageshow",resume);
      cleanup=()=>{
        unsubscribe();cancelAnimationFrame(raf);raf=0;clearScene();presenter?.destroy();presenter=null;
        perfObserver.disconnect();media.removeEventListener?.("change",refreshPolicy);colors.removeEventListener?.("change",refreshPolicy);
        connection?.removeEventListener("change",refreshPolicy);window.removeEventListener("resize",resize);
        document.removeEventListener("visibilitychange",visibility);window.removeEventListener("pagehide",suspend);window.removeEventListener("pageshow",resume);
        style.remove();canvas.remove();delete root.dataset.tacticalFxV3;delete root.dataset.ahV3Frame;
        publish();
      };
    }).catch(()=>{});
    return ()=>{closed=true;cleanup();};
    // A run owns the renderer; subsequent confirmed snapshots arrive through its receipt sink.
  },[eligible,runId,fieldRef,rootRef]);
  return eligible?active:"off";
}
