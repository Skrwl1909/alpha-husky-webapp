import {PERMANENT_SKILL_VARIANTS,permanentSkill,type PermanentSkillId} from "../../data/permanentSkillCatalog";
import {permanentSkillsEnabled} from "../../data/permanentSkillSpecializations";
import {PermanentSkillControls,permanentNodeState,usePermanentSkillProjection} from "./PermanentSkillControls";
import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {createPortal} from 'react-dom';
import {LegacySignalAtlas} from './SignalAtlas';
import {useBattleStore} from '../../store/battleStore';
import {ATLAS_CATALOG, atlasCost, type AtlasNode} from '../../data/atlas/rules';
import {HERO_PATHS,HERO_SKILLS,UPGRADES,canSelectLungeDoctrine,resolveGrowthSkill,WIDE_LUNGE,type HeroId,type Discipline,type HeroGrowth} from '../../data/playerGrowth';
import {savedGrowthHero,growthPreviewBase,DOCTRINE_TRADEOFF} from '../../data/buildPreview';
import {UNIT_DEFS} from '../../data/units';
import {getSkill} from '../../data/skills';
import {tacticalActionImageForSkill} from '../tacticalActionIcons';
import {skillEffectView} from '../skillEffectView';
import {ATLAS_SECTORS,hasActiveGrowthRun,HERO_TITLES,HERO_SUBTITLES,PATH_EXPLANATIONS,availableAtlasUpgrade,getNodeView} from './model';
import css from './specializationAtlas.css?raw';
import {CanonicalUnitPortrait} from "../PlayerIdentity";
import {SkillGeometryPreview} from "./SkillGeometryPreview";
import {TreeEquipmentBranches} from "./TreeEquipmentBranches";
import {SkillTreeTrainingLink} from "./SkillTreeTrainingLink";
const atlasContext = new Map<HeroId,{selected:string;zoom:number;left:number;top:number}>();
const root='/images/tactical_ops/signal_atlas/v3/runtime/';
type Props={onClose:()=>void;onOpenLoadout?:(hero:HeroId)=>void;onOpenMastery?:(hero?:HeroId)=>void;onOpenPet?:()=>void;target?:ReturnType<typeof availableAtlasUpgrade>;initialHero?:HeroId;initialPermanentSkill?:PermanentSkillId;embedded?:boolean;readOnly?:boolean};
type Node={id:string;title:string;family:string;x:number;y:number;requires:string[];skillId?:string;rank?:0|1|2;discipline?:Discipline;cost:number;description:string;talent?:AtlasNode;variant?:"blood"|"link"|"heavy"|"wide";permanent?:PermanentSkillId};
const WAVE2_IDS=new Set<string>(["alpha-dominance-v1","cnc-piercing-advance-v1","shadow-spirit-link-v1","pet-pack-guardian-v1"]);
export function specializationLayout(heroId:HeroId, talents:AtlasNode[]=ATLAS_CATALOG.nodes, compact=false, permanent=false, wave2=false):Node[]{
 const nodes:Node[]=[{id:'core',title:'COMBAT CORE',family:'core',x:compact?180:380,y:68,requires:[],cost:0,description:'Master three combat actions, shape a specialization and unlock new tactical effects for future missions.'}];
 HERO_SKILLS[heroId].forEach((id,i)=>{
  const x=compact?60+i*120:180+i*200;
  nodes.push({id:id+':0',skillId:id,rank:0,title:getSkill(id).name,family:'active',x,y:182,requires:['core'],cost:0,description:getSkill(id).desc});
  for(const rank of [1,2] as const){const u=UPGRADES.find(u=>u.skillId===id&&u.rank===rank)!;
   nodes.push({id:id+':'+rank,skillId:id,rank,title:u.label,family:'upgrade',x,y:182+rank*103,requires:[id+':'+(rank-1)],cost:1,description:u.description});}
 });
 // Alternatives remain in their real action family. Each edge represents an
 // authored prerequisite, not a decorative skill invented by the layout.
 const variants=permanent?PERMANENT_SKILL_VARIANTS.filter(v=>v.owner===heroId&&(wave2||!WAVE2_IDS.has(v.id))):[];
 const pathOffset=variants.length?(heroId==='alpha'?245:200):heroId==='alpha'?180:0;
 variants.forEach((v,i)=>{
  const col=HERO_SKILLS[heroId].indexOf(v.baseId);
  const peers=variants.filter(other=>other.slot===v.slot);
  const row=peers.indexOf(v);
  const x=heroId==="alpha"&&peers.length>1
   ?(compact?116+row*94:290+row*180)
   :(compact?60+Math.max(0,col)*120:180+Math.max(0,col)*200);
  // The Spirit Link alternative proof can come from Mastery; its visible rank
  // route is only an optional prerequisite. Inspector states the exact OR.
  nodes.push({id:v.id,permanent:v.id,skillId:v.id,title:v.name,family:"mutation",x,
    y:heroId==='alpha'&&peers.length>1?500:heroId==='alpha'?520:500+row*104,requires:[v.baseId+":"+v.rank],description:v.desc,cost:0});
 });
 HERO_PATHS[heroId].forEach((path,i)=>{
  const x=compact?90+i*180:190+i*380;
  nodes.push({id:'atlas:doctrine:'+path,discipline:path,title:path.toUpperCase(),family:'doctrine',x,y:535+pathOffset,requires:['core'],cost:0,description:PATH_EXPLANATIONS[path]+' '+DOCTRINE_TRADEOFF[path]});
  const branch=talents.filter(n=>n.heroId===heroId&&n.discipline===path);
  const depth=(n:AtlasNode,seen=new Set<string>()):number=>{
   if(seen.has(n.id))throw Error('atlas_catalog_cycle');
   const next=new Set([...seen,n.id]);
   return n.requires.length?1+Math.max(...n.requires.map(id=>{const p=branch.find(p=>p.id===id);if(!p)throw Error('atlas_missing_dependency');return depth(p,next);})):0;
  };
  const groups=new Map<number,AtlasNode[]>();
  branch.forEach(n=>{const d=depth(n);groups.set(d,[...(groups.get(d)??[]),n]);});
  let y=670+pathOffset;
  for(const level of [...groups.keys()].sort((a,b)=>a-b)){
   const group=groups.get(level)!;
   group.forEach((n,index)=>{
    const columns=Math.min(2,group.length),column=index%2;
    nodes.push({id:n.id,title:n.title,family:n.family,x:x+(columns===1?0:column===0?-(compact?45:82):(compact?45:82)),y:y+Math.floor(index/2)*140,
     requires:[...(n.requires.length?n.requires:['atlas:doctrine:'+path]),...n.rankRequirements.map(p=>p.skillId+':'+p.rank)],
     discipline:path as Discipline,cost:n.cost,description:n.description,skillId:n.skillId,talent:n});
   });
   y+=Math.ceil(group.length/2)*140;
  }
 });
 const y=Math.max(...nodes.map(n=>n.y))+150;
 if(heroId==='alpha')for(const [i,id,skill,variant,title,desc] of [
  [0,'blood-scent-v1','alpha-rend','blood','Blood Scent','Once per fight: STRIKE on a bleeding target reduces an active REND cooldown by one.'],
  [1,'pack-link-v1','alpha-howl','link','Pack Link','Once per fight: HOWL grants adjacent teammates 25% GUARD until their next turn.']
 ] as const)nodes.push({id,skillId:skill,variant,title,description:desc,family:'synergy',x:compact?(i===0?150:270):(i===0?335:535),y:variants.length?630:500,requires:[skill+':1'],cost:1});
 if(heroId==='ally-02')for(const [i,variant,title,desc] of [
  [0,'heavy','Heavy Lunge','Existing concentrated LUNGE. Uses its accepted sidegrade and mastery.'],
  [1,'wide','Wide Lunge','Replaces LUNGE with a 1.00× area attack. Geometry follows the accepted sidegrade.']
 ] as const)nodes.push({id:'variant:'+variant,skillId:'u02-burst',variant,title,description:desc,family:'mutation',discipline:'pursuer',x:compact?90+i*180:190+i*380,y,requires:['u02-burst:1','atlas:doctrine:pursuer'],cost:0});
 return nodes;
}
/** Geometry is presentation only. Every edge still comes from authored requires. */
function treeEdge(p:Node,n:Node,width:number):string {
 const dx=n.x-p.x,dy=n.y-p.y;
 const end=n.y-24;
 if(p.family==="core"&&n.family==="doctrine"){
   const x=n.x<width/2?11:width-11;
   return `M ${p.x} ${p.y+40} C ${p.x} ${p.y+60}, ${x} ${p.y+60}, ${x} ${p.y+112} L ${x} ${n.y-54} Q ${x} ${n.y-30} ${n.x} ${end}`;
 }
 // A prerequisite does not pass through the intervening rank icon. A
 // distinct branch around that icon represents the actual direct rank-I edge.
 if(p.rank===1&&n.rank===undefined&&dy>150){
   const side=dx<0?-1:dx>0?1:n.x>=width/2?1:-1;
   const branchX=p.x+side*45;
   return `M ${p.x} ${p.y+26} C ${branchX} ${p.y+44}, ${branchX} ${p.y+48}, ${branchX} ${p.y+76} L ${branchX} ${n.y-54} Q ${branchX} ${n.y-35} ${n.x} ${end}`;
 }
 const start=p.y+(p.family==="core"?44:24);
 const mid=start+(end-start)*.5;
 return `M ${p.x} ${start} C ${p.x} ${mid}, ${n.x} ${mid}, ${n.x} ${end}`;
}
export function SpecializationAtlas(props:Props){
 const progression=useBattleStore(s=>s.progression);
 return progression?.signalAtlasV3 ? <NetworkAtlas {...props}/> : <LegacySignalAtlas {...props}/>;
}
function AtlasPortrait({id,core=false}:{id:HeroId;core?:boolean}){return <CanonicalUnitPortrait className="sav3-portrait" unitId={id} variant={core?"portrait":"avatar"} fallbackUrl={UNIT_DEFS[id].portrait}/>}
function NetworkAtlas({onClose,onOpenLoadout,onOpenMastery,onOpenPet,target,initialHero,initialPermanentSkill,embedded=false,readOnly=false}:Props){
 const state=useBattleStore(s=>s.progression)!;
 const permanentProjection=usePermanentSkillProjection(),showPermanent=permanentSkillsEnabled(state),showWave2=state.skillSpecializationsWave2Available===true||permanentProjection?.entries.some(e=>WAVE2_IDS.has(e.skillId))===true;
 const status=useBattleStore(s=>s.progressionStatus);
 const pending=useBattleStore(s=>s.progressionCommitPending);
 const error=useBattleStore(s=>s.progressionError);
 const upgrade=useBattleStore(s=>s.upgradeGrowth),respec=useBattleStore(s=>s.respecGrowth),refresh=useBattleStore(s=>s.loadFoundationProgression);
 const saveDoctrine=useBattleStore(s=>s.selectLungeDoctrine);
 const [heroId,setHero]=useState<HeroId>(target?.heroId??initialHero??'alpha');
 const hero=savedGrowthHero(state.playerGrowth,heroId)!;
 const [preview,setPreview]=useState<Discipline>(hero.discipline??HERO_PATHS[heroId][0]);
 const [selected,setSelected]=useState(initialPermanentSkill??(target?target.skillId+':'+target.rank:atlasContext.get(heroId)?.selected??'core'));
 const [busy,setBusy]=useState(false),[feedback,setFeedback]=useState('');
 const [confirmReset,setConfirmReset]=useState(false);
 const [inspectorOpen,setInspectorOpen]=useState(Boolean(target||initialPermanentSkill||atlasContext.get(heroId)?.selected&&atlasContext.get(heroId)?.selected!=='core'));
 const [optionsOpen,setOptionsOpen]=useState(false);
 const [viewportWidth,setViewportWidth]=useState(360);
 const [zoom,setZoom]=useState(atlasContext.get(heroId)?.zoom??1);
 const [acquired,setAcquired]=useState('');
 const pulseTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const drag=useRef<{id:number;x:number;y:number;left:number;top:number}|null>(null);
 const variantJump=useRef(false);
 const pinch=useRef<{points:Map<number,{x:number;y:number}>;distance:number;zoom:number}>({points:new Map(),distance:0,zoom:1});
 const mutation=useRef(false),dialog=useRef<HTMLElement>(null),scroll=useRef<HTMLDivElement>(null);
 const [windowWidth,setWindowWidth]=useState(()=>typeof window!=="undefined"?window.innerWidth:390);
 const compact=windowWidth<=1050,stacked=windowWidth<=700;
 useEffect(()=>{const resize=()=>setWindowWidth(window.innerWidth);window.addEventListener("resize",resize);return()=>window.removeEventListener("resize",resize);},[]);
 const mapWidth=compact?360:760;
 const fit=Math.min(compact?1.2:1,viewportWidth/mapWidth);
 const scale=Math.max(.75,Math.min(1.35,fit*zoom));
 useEffect(()=>{const el=scroll.current;if(!el)return;const observer=new ResizeObserver(()=>setViewportWidth(el.clientWidth));observer.observe(el);setViewportWidth(el.clientWidth);return()=>observer.disconnect();},[]);
 useEffect(()=>()=>{if(pulseTimer.current)clearTimeout(pulseTimer.current);},[]);
 const nodes=specializationLayout(heroId,ATLAS_CATALOG.nodes,compact,showPermanent,showWave2),mapHeight=Math.max(...nodes.map(n=>n.y))+110,node=nodes.find(n=>n.id===selected)??nodes[0];
 const points=state.playerGrowth!.earnedPoints-state.playerGrowth!.spentPoints;
 const repeatable=state.growthRespecRepeatable===true;
 const refund=Object.values(hero.ranks).reduce((a,b)=>a+b,0)+atlasCost(hero)+(hero.packLink?1:0)+(hero.bloodScent?1:0);
 const locked=hasActiveGrowthRun(state)||state.lastHowl?.status==='ACTIVE';
 const offline=status==='error'||!hero;
 const disabled=busy||pending||offline||status==='loading';
 useEffect(()=>{setPreview(hero.discipline??HERO_PATHS[heroId][0]);},[heroId,hero.discipline]);
 function changeHero(id:HeroId){if(id===heroId)return;rememberContext();setHero(id);setSelected('core');setInspectorOpen(false);setConfirmReset(false);setOptionsOpen(false);setFeedback('');setAcquired('');setZoom(1);scroll.current?.scrollTo({top:0,left:0});}
 function adjustZoom(next:number){const el=scroll.current;if(!el)return;const ratio=Math.max(.75,Math.min(1.35,fit*next))/scale;const cy=(el.scrollTop+el.clientHeight/2)*ratio,cx=(el.scrollLeft+el.clientWidth/2)*ratio;setZoom(next);requestAnimationFrame(()=>{el.scrollTop=Math.max(0,cy-el.clientHeight/2);el.scrollLeft=Math.max(0,cx-el.clientWidth/2);});}
 function jumpTo(n:Node){const el=scroll.current;if(!el)return;el.scrollTo({top:Math.max(0,n.y*scale-el.clientHeight/2),left:Math.max(0,n.x*scale-el.clientWidth/2)});}
 function inspect(n:Node){setSelected(n.id);if(n.discipline)setPreview(n.discipline);setFeedback('');setInspectorOpen(true);setOptionsOpen(false);setConfirmReset(false);
  requestAnimationFrame(()=>{const el=scroll.current;if(!el)return;const y=n.y*scale;if(y<el.scrollTop+42||y>el.scrollTop+el.clientHeight-64||n.x*scale<el.scrollLeft+35||n.x*scale>el.scrollLeft+el.clientWidth-35)jumpTo(n);});
 }
 useEffect(()=>{const el=scroll.current;if(!el)return;
  const prior=atlasContext.get(heroId);
  if(target||initialPermanentSkill)requestAnimationFrame(()=>jumpTo(node));
  else if(prior)requestAnimationFrame(()=>el.scrollTo({top:prior.top,left:prior.left}));
 },[]);
 const currentContext=useRef({heroId,selected,zoom});currentContext.current={heroId,selected,zoom};
 function rememberContext(){const c=currentContext.current,el=scroll.current;if(el)atlasContext.set(c.heroId,{selected:c.selected,zoom:c.zoom,left:el.scrollLeft,top:el.scrollTop});}
 useEffect(()=>()=>rememberContext(),[]);

 // The actual graph nodes are deep under the rank/doctrine network. Expose a
 // direct path to inspect them, including on the Alpha overview. No extra selector.
 function openLungeVariant(id:'variant:heavy'|'variant:wide'){
  if(heroId==='ally-02'){const n=nodes.find(n=>n.id===id);if(n){inspect(n);jumpTo(n);}return;}
  variantJump.current=true;changeHero('ally-02');setSelected(id);setInspectorOpen(true);
 }
 useEffect(()=>{if(variantJump.current&&heroId==='ally-02'){variantJump.current=false;requestAnimationFrame(()=>jumpTo(node));}},[heroId,selected]);
 useEffect(()=>{
  if(embedded)return;
  const overflow=document.body.style.overflow,focus=document.activeElement as HTMLElement|null;
  const host=document.querySelector<HTMLElement>('#tacticalOpsRoot .t-fill'),inert=host?.inert;
  document.body.style.overflow='hidden';if(host)host.inert=true;dialog.current?.focus();
  return()=>{document.body.style.overflow=overflow;if(host)host.inert=!!inert;focus?.focus();};
 },[embedded]);
 function permanentEntry(n:Node){return permanentProjection?.entries.find(e=>e.unitId===heroId&&e.skillId===n.permanent)}
 function owned(n:Node,hero:HeroGrowth=savedGrowthHero(state.playerGrowth,heroId)!){if(n.permanent)return !!permanentEntry(n)?.owned;if(n.variant==='blood')return !!hero.bloodScent;if(n.variant==='link')return !!hero.packLink;if(n.variant==='wide')return hero.lungeDoctrine==='wide-v1';if(n.variant==='heavy')return canSelectLungeDoctrine(hero)&&!hero.lungeDoctrine;if(n.family==='core'||n.rank===0)return true;if(n.talent)return hero.atlasNodes?.includes(n.id)??false;
  if(n.family==='doctrine')return hero.discipline===n.discipline;return (hero.ranks[n.skillId!]??0)>=(n.rank??99);}
 function reason(n:Node):string{
  if(n.permanent)return permanentNodeState(permanentEntry(n));
  if(owned(n))return 'RECORDED';if(offline)return 'OFFLINE';if(locked)return 'ACTIVE RUN';
  if(n.discipline&&hero.discipline&&hero.discipline!==n.discipline&&(Object.keys(hero.ranks).length||hero.atlasNodes?.length))return 'OTHER DOCTRINE';
  if(n.family==='doctrine')return 'AVAILABLE';
  if(n.variant){if(n.variant==='blood'||n.variant==='link'){if(!(n.variant==='blood'?state.bloodScentCostV1:state.packLinkCostV1))return 'UNAVAILABLE';if(!hero.ranks[n.skillId!])return 'PREREQUISITES';return points>=1?'AVAILABLE':'NO POINTS';}
   return !state.lungeDoctrineAvailable?'UNAVAILABLE':canSelectLungeDoctrine(hero)?'AVAILABLE':'PREREQUISITES';}
  if(n.talent){const t=n.talent;if(hero.discipline!==n.discipline)return 'CHOOSE DOCTRINE';
   if(t.requires.some(id=>!hero.atlasNodes?.includes(id))||t.rankRequirements.some(p=>(hero.ranks[p.skillId]??0)<p.rank))return 'PREREQUISITES';
   return points>=n.cost?'AVAILABLE':'NO POINTS';}
  return getNodeView(heroId,n.skillId!,n.rank!,hero,preview,points,growthPreviewBase(n.skillId!,state),locked,repeatable).state==='available'?'AVAILABLE':
   getNodeView(heroId,n.skillId!,n.rank!,hero,preview,points,growthPreviewBase(n.skillId!,state),locked,repeatable).reason;
 }
 async function buy(){
  if(readOnly||mutation.current||disabled||reason(node)!=='AVAILABLE')return;
  mutation.current=true;setBusy(true);setFeedback('');
  try{if(node.variant==='heavy'||node.variant==='wide'){await saveDoctrine(node.variant==='wide'?'wide-v1':'heavy');}
   else await upgrade(heroId,node.discipline??hero.discipline??preview,node.talent||node.variant||node.family==='doctrine'?node.id:node.skillId!,node.talent||node.variant||node.family==='doctrine'?1:node.rank as 1|2);
   const saved=useBattleStore.getState(),confirmedHero=savedGrowthHero(saved.progression?.playerGrowth,heroId);
   if(!saved.progressionError&&confirmedHero&&owned(node,confirmedHero)){
    setFeedback(node.cost?'Talent unlocked.':'Build updated.');setAcquired(node.id);
    if(pulseTimer.current)clearTimeout(pulseTimer.current);
    pulseTimer.current=setTimeout(()=>setAcquired(''),850);
   }else if(!saved.progressionError)setFeedback('Change not confirmed. Refresh before trying again.');}catch(e){setFeedback(String(e));}finally{setBusy(false);mutation.current=false;}
 }
 async function reset(){
  if(mutation.current||!canReset)return;
  mutation.current=true;setBusy(true);setFeedback('');
  const priorRevision=state.revision,priorPoints=points,expectedRefund=refund;
  try{
   await respec(heroId);
   const saved=useBattleStore.getState(),data=saved.progression,after=savedGrowthHero(data?.playerGrowth,heroId);
   const unspent=data?.playerGrowth ? data.playerGrowth.earnedPoints-data.playerGrowth.spentPoints : -1;
   if(!saved.progressionError&&data&&data.revision>priorRevision&&after?.respecUsed&&!after.discipline&&!Object.keys(after.ranks).length&&!after.atlasNodes?.length&&!after.packLink&&!after.bloodScent&&!after.lungeDoctrine&&unspent===priorPoints+expectedRefund){
    setFeedback(`Build refunded · ${expectedRefund} point${expectedRefund===1?'':'s'} returned. Choose a different doctrine or rank for your next operation.`);
    setAcquired('');setSelected('core');setConfirmReset(false);
   } else if(!saved.progressionError)setFeedback('Reset not confirmed. Refresh before making another change.');
  }finally{setBusy(false);mutation.current=false;}}

 const familyFile:Record<string,string>={active:'active_skill',upgrade:'active_skill',doctrine:'doctrine',passive:'passive_talent',mutation:'skill_mutation',synergy:'synergy',capstone:'capstone'};
 const picture=(n:Node)=>n.variant?root+'variants/atlas_variant_'+({blood:'blood_scent',link:'pack_link',heavy:'heavy_lunge',wide:'wide_lunge'}[n.variant])+'_v1.webp':n.family==='core'?UNIT_DEFS[heroId].portrait:n.family==='capstone'?root+'capstones/atlas_capstone_'+n.discipline+'_v1.webp':
  n.family==='doctrine'?root+'capstones/atlas_capstone_'+n.discipline+'_v1.webp':tacticalActionImageForSkill(n.skillId??HERO_SKILLS[heroId][0]);
 const route=new Set<string>();
 function visit(n:Node){if(route.has(n.id))return;route.add(n.id);n.requires.forEach(id=>{const p=nodes.find(p=>p.id===id);if(p)visit(p);});}
 visit(node);
 const statusFor=(n:Node)=>owned(n)?'owned':!disabled&&(reason(n)==='AVAILABLE'||n.permanent&&reason(n)==='AVAILABLE TO UNLOCK')?'available':'locked';
 const isEquipped=(n:Node)=>n.permanent?permanentEntry(n)?.equipped===true:n.variant==='heavy'||n.variant==='wide'?owned(n):false;
 const selectedReason=reason(node),isOwned=owned(node),available=statusFor(node)==='available';
 const lungeVariant=node.variant==='heavy'||node.variant==='wide';
 const previewHero:HeroGrowth|undefined=lungeVariant?{...hero,rulesVersion: Math.max(2,hero.rulesVersion??1) as 2|3, discipline:'pursuer' as const,ranks:{...hero.ranks,'u02-burst':hero.ranks['u02-burst']||1},lungeDoctrine:node.variant==='wide'?WIDE_LUNGE:undefined}:undefined;
 const variantSkill=previewHero?resolveGrowthSkill(growthPreviewBase('u02-burst',state),previewHero):undefined;
 const variantDamage=variantSkill?.effects.find(e=>e.kind==='damage')?.multiplier;
 const cnc=savedGrowthHero(state.playerGrowth,'ally-02');
 const cncEligible=canSelectLungeDoctrine(cnc);
 const variantBadge=(v:'heavy'|'wide')=>cncEligible&&(cnc?.lungeDoctrine??'heavy')===(v==='wide'?WIDE_LUNGE:'heavy')?'Equipped':!state.lungeDoctrineAvailable?'Unavailable':cncEligible&&!locked&&!readOnly?'Available':'Locked';
 const familyLabel:Record<string,string>={core:'Combat core',active:'Base action',upgrade:'Skill upgrade',doctrine:'Doctrine',passive:'Passive talent',mutation:'Mutation',synergy:'Synergy',capstone:'Capstone'};
 const earnedNodes=nodes.filter(n=>n.cost>0&&owned(n)),earned=earnedNodes.length;
 const pathTalents=nodes.filter(n=>n.talent&&n.discipline===hero.discipline),capstones=nodes.filter(n=>n.family==='capstone');
 const requirements=node.requires.map(id=>nodes.find(n=>n.id===id)).filter((n):n is Node=>!!n&&n.family!=='core');
 const changes=node.rank!==undefined&&node.rank>0&&!isOwned?getNodeView(heroId,node.skillId!,node.rank,hero,preview,points,growthPreviewBase(node.skillId!,state),locked,repeatable).changes:[];
 const reasonText:Record<string,string>={'OFFLINE':'Progression is unavailable. Reconnect to make changes.','ACTIVE RUN':'Finish the current mission before changing your build.','OTHER DOCTRINE':repeatable?'Your current doctrine prevents this choice. Open Build options to refund this hero.':'Your current doctrine prevents this choice.','CHOOSE DOCTRINE':'Select the required doctrine first.','PREREQUISITES':'Unlock the required talents or ranks first.','NO POINTS':'Earn more specialization points to unlock this talent.','UNAVAILABLE':'This option is not available for your current build.'};
 const canReset=!readOnly&&!disabled&&!locked&&(repeatable||!hero.respecUsed)&&!!Object.keys(hero.ranks).length;
 const selectedSkill=node.permanent?permanentSkill(node.permanent)?.skill:node.rank!==undefined?resolveGrowthSkill(growthPreviewBase(node.skillId!,state),hero):undefined;
 const actionLabel=busy?'SAVING…':isOwned?(lungeVariant?'EQUIPPED':'UNLOCKED'):node.cost?`UNLOCK · ${node.cost} POINT${node.cost>1?'S':''}`:lungeVariant?'EQUIP VARIANT':node.variant?'SELECT VARIANT':'SELECT DOCTRINE';
 const content=<section className={embedded?"sav3 sav3-embedded":"sav3"} role={embedded?"region":"dialog"} aria-modal={embedded?undefined:true} data-tactical-escape-owner={embedded?undefined:true} aria-label="Signal Atlas specialization network" tabIndex={-1} ref={dialog}
  onKeyDown={e=>{if(embedded)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(confirmReset)setConfirmReset(false);else {rememberContext();onClose();}return;}if(e.key==='Tab'){const list=[...dialog.current!.querySelectorAll<HTMLElement>('button:not(:disabled),select:not(:disabled),[tabindex="0"]')].filter(el=>el.getClientRects().length>0);const first=list[0],last=list.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
  <style>{embedded?css.replace("#tacticalOpsBrowserExit{visibility:hidden}",""):css}</style>
  <header className="sav3-header">{!embedded&&<button className="sav3-icon-button sav3-return" onClick={()=>{rememberContext();onOpenLoadout?onOpenLoadout(heroId):onClose()}} aria-label="Back to Squad">←</button>}<div><h2>Skill Tree</h2></div><div className="sav3-points" aria-label={points+' available specialization points'}><strong>{points}</strong><small>POINTS</small></div></header>
  {!embedded&&<nav aria-label="Heroes">{(Object.keys(HERO_PATHS) as HeroId[]).map(id=><button key={id} aria-pressed={heroId===id} disabled={busy||pending} onClick={()=>changeHero(id)}><AtlasPortrait id={id}/><span>{HERO_TITLES[id]}</span></button>)}{onOpenPet&&state.equippedPet&&<button type="button" aria-label={"PET · "+state.equippedPet.name} disabled={busy||pending} aria-pressed={false} onClick={()=>{rememberContext();onOpenPet()}}><CanonicalUnitPortrait className="sav3-portrait" unitId={"pet:"+state.equippedPet.id} fallbackUrl={state.equippedPet.img}/><span>PET</span></button>}</nav>}
  <div className="sav3-buildbar"><div><strong>{hero.discipline?.toUpperCase()??'CHOOSE YOUR DOCTRINE'}</strong><span>{earned} talents · {HERO_SUBTITLES[heroId]}</span></div>{onOpenMastery&&<button type="button" className="sav3-mastery-link" onClick={()=>{rememberContext();onOpenMastery(heroId)}}>Mastery</button>}<button className="sav3-icon-button" aria-label="Build options" aria-expanded={optionsOpen} onClick={()=>{setInspectorOpen(true);setOptionsOpen(v=>!v);setConfirmReset(false);}}>···</button></div>
  {locked&&<p className="sav3-alert">Mission in progress · finish it to change your build.</p>}
  <div className="sav3-workspace"><div className="sav3-graph">
    <div className="sav3-scroll" ref={scroll} tabIndex={0} aria-label="Scrollable specialization network"
     onTouchStart={e=>{if(e.touches.length===2){const [a,b]=[e.touches[0],e.touches[1]];pinch.current.distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);pinch.current.zoom=zoom;}}}
     onTouchMove={e=>{if(e.touches.length!==2||!pinch.current.distance)return;const [a,b]=[e.touches[0],e.touches[1]];adjustZoom(Math.max(.75/fit,Math.min(1.35/fit,pinch.current.zoom*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/pinch.current.distance)));}}
     onTouchEnd={()=>{pinch.current.distance=0;}} onTouchCancel={()=>{pinch.current.distance=0;}}
     onPointerDown={e=>{if(e.pointerType!=='mouse'||e.button!==0||(e.target as Element).closest('button'))return;const el=e.currentTarget;drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:el.scrollLeft,top:el.scrollTop};el.setPointerCapture(e.pointerId);}}
     onPointerMove={e=>{const d=drag.current;if(d?.id!==e.pointerId)return;e.currentTarget.scrollLeft=d.left+d.x-e.clientX;e.currentTarget.scrollTop=d.top+d.y-e.clientY;}}
     onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} onLostPointerCapture={()=>{drag.current=null;}}>
     <div className="sav3-map-space" style={{width:mapWidth*scale,height:mapHeight*scale}}><div className={`sav3-map ${compact?"compact":""}`} style={{width:mapWidth,height:mapHeight,transform:`scale(${scale})`}}>
       <div className="sav3-world-art" aria-hidden="true"/>
       <div className="sav3-doctrine-heading" style={{top:Math.min(...nodes.filter(n=>n.family==="doctrine").map(n=>n.y))-62}}>Disciplines &amp; talents</div>
       <svg width={mapWidth} height={mapHeight} aria-hidden="true">{nodes.flatMap(n=>n.requires.map(id=>{const p=nodes.find(p=>p.id===id);return p?<path key={n.id+id} d={treeEdge(p,n,mapWidth)} className={`${p.family==='core'&&n.family==='doctrine'?'doctrine-trunk ':''}${n.y-p.y>250&&!n.permanent?'far-link ':''}${owned(n)&&owned(p)?'owned':statusFor(n)==='available'&&owned(p)?'available':''} ${route.has(n.id)&&route.has(id)?'route':''} ${acquired===n.id&&owned(n)?'acquired':''}`}/>:null;}))}</svg>
       {nodes.map(n=>{const st=statusFor(n);return <button key={n.id} data-atlas-node={n.id} data-atlas-family={n.family} className={`sav3-node ${n.family} ${st} ${isEquipped(n)?'is-equipped':''} ${selected===n.id?'selected':''} ${route.has(n.id)?'route-node':''} ${acquired===n.id&&owned(n)?'acquired':''}`} style={{left:n.x,top:n.y,backgroundImage:`url("${root+(n.family==='core'?'frames/atlas_combat_core_bezel_v2.webp':'frames/atlas_node_'+familyFile[n.family]+'_v1.webp')}")`} as CSSProperties}
        aria-label={`${n.title}: ${isEquipped(n)?"EQUIPPED":reason(n)}`} aria-pressed={selected===n.id} onClick={()=>inspect(n)}>
        <>{n.family==="core"?<AtlasPortrait id={heroId} core/>:<img src={picture(n)} alt="" onError={e=>{e.currentTarget.hidden=true;}}/>}<span className="sav3-node-title">{n.family==="core"?"Combat Core":n.family==="mutation"?n.title.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()):n.title}</span></>
        {n.rank!==undefined&&n.rank>0&&<b className="sav3-rank" aria-hidden="true">{n.rank===1?'I':'II'}</b>}
        <i className="sav3-node-state" aria-hidden="true">{isEquipped(n)?'◆':owned(n)?'✓':st==='available'?(n.cost?`+${n.cost}`:'+'):<svg viewBox="0 0 16 16"><rect x="3.5" y="7" width="9" height="7" rx="1.4"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>}</i></button>;})}
     </div></div>
    </div>
    <div className="sav3-map-tools" aria-label="Map controls"><div className="sav3-legend"><span className="equipped">◆ Equipped</span><span>✓ Owned</span><span className="available">＋ Available</span><span className="locked">▣ Locked</span></div>
     <div className="sav3-map-controls"><button className="sav3-icon-button" aria-label="Zoom out" disabled={scale<=.751} onClick={()=>adjustZoom(Math.max(.75/fit,zoom-.15))}>−</button><button className="sav3-icon-button sav3-fit" aria-label="Fit map width" onClick={()=>adjustZoom(1)}>{Math.round(scale*100)}%</button><button className="sav3-icon-button" aria-label="Zoom in" disabled={scale>=1.349} onClick={()=>adjustZoom(Math.min(1.35/fit,zoom+.15))}>+</button><button className="sav3-icon-button" aria-label="Go to combat core" onClick={()=>jumpTo(nodes[0])}>⌂</button><button className="sav3-icon-button sav3-capstone-jump" aria-label="Go to capstones" onClick={()=>jumpTo(capstones.find(n=>n.discipline===hero.discipline)??capstones[0]??nodes[0])}>◇</button></div></div>
   </div>
   <aside className={`sav3-inspector ${inspectorOpen?'expanded':'collapsed'} ${node.family==='core'?'is-core':''}`}>
    <button className="sav3-inspector-toggle" aria-expanded={!stacked||inspectorOpen} disabled={!stacked} aria-controls="sav3-detail" onClick={()=>{setInspectorOpen(v=>!v);setOptionsOpen(false);setConfirmReset(false);}}>
     {node.family==="core"?<AtlasPortrait id={heroId}/>:<img key={node.id} src={picture(node)} alt="" onError={e=>{e.currentTarget.hidden=true;}}/>}<span className="sav3-inspector-heading"><small>{familyLabel[node.family]} {node.discipline?' · '+node.discipline:''}</small><strong>{node.title}</strong></span><span className={`sav3-state-pill ${statusFor(node)}`}>{node.permanent?permanentNodeState(permanentEntry(node)):isOwned?(lungeVariant?'EQUIPPED':'OWNED'):available?'AVAILABLE':'LOCKED'}</span><span className="sav3-chevron" aria-hidden="true">{inspectorOpen?'⌄':'⌃'}</span>
    </button>
    <div id="sav3-detail" className="sav3-detail" aria-live="polite">
     {optionsOpen?<div className="sav3-options"><h3>Build options</h3>{heroId==="ally-02"&&<div className="sav3-lunge-links">{(["heavy","wide"] as const).map(v=><button key={v} onClick={()=>openLungeVariant(v==="heavy"?"variant:heavy":"variant:wide")}><strong>{v==="heavy"?"Heavy Lunge":"Wide Lunge"}</strong><small>{variantBadge(v)}</small></button>)}</div>}<TreeEquipmentBranches key={heroId} heroId={heroId} readOnly={readOnly}/><button onClick={()=>refresh()} disabled={busy||pending}>Refresh server state</button><button disabled={!canReset} onClick={()=>setConfirmReset(!confirmReset)}>{repeatable?'Reset build · refund this hero':'One-time reset · refund this hero'}</button>
       {confirmReset&&<div className="sav3-confirm"><p>{repeatable?`Refund ${refund} spent point${refund===1?'':'s'} and clear only ${HERO_TITLES[heroId]}'s ranks, doctrine and Atlas talents. Other heroes, Pack Mastery and earned progression stay intact. This applies only to future missions; build your new specialization after confirming.`:`Refund all ranks and Atlas talents for ${HERO_TITLES[heroId]}? This consumes the existing one-time reset.`}</p><button onClick={reset} disabled={!canReset}>Confirm reset</button><button onClick={()=>setConfirmReset(false)}>Cancel</button></div>}
       {onOpenMastery&&<button onClick={()=>{rememberContext();onOpenMastery(heroId)}}>Mastery</button>}
       <SkillTreeTrainingLink key={"training:"+heroId} heroId={heroId} readOnly={readOnly}/>
       <h3>Current build</h3><div className="sav3-build-summary"><strong>{hero.discipline?.toUpperCase()??'NO DOCTRINE SELECTED'}</strong><p>{earned} talents recorded for {HERO_TITLES[heroId]}.</p>{earnedNodes.map(n=><button className="sav3-summary-node" key={n.id} onClick={()=>{inspect(n);jumpTo(n);}}><span>✓</span>{n.title}</button>)}{capstones.map(n=><button className="sav3-summary-node capstone" key={n.id} onClick={()=>{inspect(n);jumpTo(n);}}><img src={picture(n)} alt=""/><div><strong>{n.title}</strong><small>{owned(n)?'UNLOCKED':n.discipline?.toUpperCase()+' CAPSTONE'}</small></div></button>)}</div><button onClick={()=>{setOptionsOpen(false);setConfirmReset(false);}}>Back to talent</button>
      </div>:<>
       {!node.permanent&&<p className="sav3-effect">{node.description}</p>}{selectedSkill&&!node.permanent&&<SkillGeometryPreview skill={selectedSkill}/>} {node.permanent&&<PermanentSkillControls key={node.id} unitId={heroId} skillId={node.permanent} readOnly={readOnly||locked||disabled} compact/>}{node.permanent&&!isOwned&&!available&&requirements[0]&&<button className="sav3-requirement" onClick={()=>{inspect(requirements[0]);jumpTo(requirements[0])}}>View {requirements[0].title}</button>} {variantSkill&&<div className="sav3-deltas" aria-label="Specialization preview"><span>Preview · {skillEffectView(variantSkill,previewHero).geometry}</span><span>{typeof variantDamage==='number'?Math.round(variantDamage*100)+'% damage per target':'See skill effects'}</span><span>One equipped A2 · future eligible missions and personal Squad Defense.</span></div>}{!!changes.length&&<div className="sav3-deltas">{changes.map(change=><span key={change}>{change}</span>)}</div>}
       {!!requirements.length&&!node.permanent&&<div className="sav3-requirements"><small>{node.permanent==="shadow-spirit-link-v1"?"RANK PATH · OR FOUNDATION MASTERY 8/8":"PREREQUISITES"}</small>{requirements.map(r=><button key={r.id} className={`sav3-requirement ${owned(r)?'met':''}`} onClick={()=>{inspect(r);jumpTo(r);}}><span>{owned(r)?'✓':'◇'}</span>{r.title}{r.rank?' · Rank '+r.rank:''}</button>)}</div>}
       {!hero.discipline&&node.family==='upgrade'&&<label className="sav3-doctrine-choice">Choose doctrine<select value={preview} onChange={e=>setPreview(e.target.value as Discipline)}>{HERO_PATHS[heroId].map(p=><option key={p}>{p}</option>)}</select></label>}
       {!isOwned&&!available&&<p className="sav3-lock-reason">{reasonText[selectedReason]??selectedReason}</p>}
      </>}
    </div>
    {!optionsOpen&&!node.permanent&&<div className="sav3-action"><button className={`sav3-primary ${isOwned?'confirmed':''}`} disabled={readOnly||disabled||selectedReason!=='AVAILABLE'} onClick={buy} aria-label={actionLabel}>{isOwned?(lungeVariant?'✓ EQUIPPED':'✓  UNLOCKED'):readOnly?'READ-ONLY PREVIEW':actionLabel}</button></div>}
    {(error||feedback)&&<div className={`sav3-status ${error?'error':''}`} role="status">{error||feedback}</div>}
   </aside>
  </div>
 </section>;
 return embedded?content:createPortal(content,document.body);
}
