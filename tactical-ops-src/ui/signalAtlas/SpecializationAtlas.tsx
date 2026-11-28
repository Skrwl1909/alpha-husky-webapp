import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {createPortal} from 'react-dom';
import {LegacySignalAtlas} from './SignalAtlas';
import {useBattleStore} from '../../store/battleStore';
import {ATLAS_CATALOG, type AtlasNode} from '../../data/atlas/rules';
import {HERO_PATHS,HERO_SKILLS,UPGRADES,type HeroId,type Discipline} from '../../data/playerGrowth';
import {savedGrowthHero,growthPreviewBase,DOCTRINE_TRADEOFF} from '../../data/buildPreview';
import {UNIT_DEFS} from '../../data/units';
import {getSkill} from '../../data/skills';
import {tacticalActionImageForSkill} from '../tacticalActionIcons';
import {ATLAS_SECTORS,hasActiveGrowthRun,HERO_TITLES,PATH_EXPLANATIONS,availableAtlasUpgrade,getNodeView} from './model';
import css from './specializationAtlas.css?raw';
const root='/images/tactical_ops/signal_atlas/v3/runtime/';
type Props={onClose:()=>void;onOpenMastery?:()=>void;target?:ReturnType<typeof availableAtlasUpgrade>};
type Node={id:string;title:string;family:string;x:number;y:number;requires:string[];skillId?:string;rank?:0|1|2;discipline?:Discipline;cost:number;description:string;talent?:AtlasNode;variant?:"blood"|"link"|"heavy"|"wide"};
export function specializationLayout(heroId:HeroId, talents:AtlasNode[]=ATLAS_CATALOG.nodes, compact=false):Node[]{
 const nodes:Node[]=[{id:'core',title:'COMBAT CORE',family:'core',x:compact?180:380,y:70,requires:[],cost:0,description:'Three active actions. Server-owned build. New talents apply in power-bound authoritative Tactical missions.'}];
 HERO_SKILLS[heroId].forEach((id,i)=>{
  const x=compact?60+i*120:180+i*200;
  nodes.push({id:id+':0',skillId:id,rank:0,title:getSkill(id).name,family:'active',x,y:190,requires:['core'],cost:0,description:getSkill(id).desc});
  for(const rank of [1,2] as const){const u=UPGRADES.find(u=>u.skillId===id&&u.rank===rank)!;
   nodes.push({id:id+':'+rank,skillId:id,rank,title:u.label,family:'upgrade',x,y:190+rank*110,requires:[id+':'+(rank-1)],cost:1,description:u.description});}
 });
 HERO_PATHS[heroId].forEach((path,i)=>{
  const x=compact?90+i*180:190+i*380;
  nodes.push({id:'atlas:doctrine:'+path,discipline:path,title:path.toUpperCase(),family:'doctrine',x,y:520,requires:['core'],cost:0,description:PATH_EXPLANATIONS[path]+' '+DOCTRINE_TRADEOFF[path]});
  const branch=talents.filter(n=>n.heroId===heroId&&n.discipline===path);
  const depth=(n:AtlasNode,seen=new Set<string>()):number=>{
   if(seen.has(n.id))throw Error('atlas_catalog_cycle');
   const next=new Set([...seen,n.id]);
   return n.requires.length?1+Math.max(...n.requires.map(id=>{const p=branch.find(p=>p.id===id);if(!p)throw Error('atlas_missing_dependency');return depth(p,next);})):0;
  };
  const groups=new Map<number,AtlasNode[]>();
  branch.forEach(n=>{const d=depth(n);groups.set(d,[...(groups.get(d)??[]),n]);});
  let y=650;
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
 ] as const)nodes.push({id,skillId:skill,variant,title,description:desc,family:'synergy',x:compact?90+i*180:190+i*380,y,requires:[skill+':1'],cost:1});
 if(heroId==='ally-02')for(const [i,variant,title,desc] of [
  [0,'heavy','Heavy Lunge','Existing concentrated LUNGE. Uses its accepted sidegrade and mastery.'],
  [1,'wide','Wide Lunge','Replaces LUNGE with a 1.00× area attack. Geometry follows the accepted sidegrade.']
 ] as const)nodes.push({id:'variant:'+variant,skillId:'u02-burst',variant,title,description:desc,family:'mutation',discipline:'pursuer',x:compact?90+i*180:190+i*380,y,requires:['u02-burst:1','atlas:doctrine:pursuer'],cost:0});
 return nodes;
}
export function SpecializationAtlas(props:Props){
 const progression=useBattleStore(s=>s.progression);
 return progression?.signalAtlasV3 ? <NetworkAtlas {...props}/> : <LegacySignalAtlas {...props}/>;
}
function NetworkAtlas({onClose,onOpenMastery,target}:Props){
 const state=useBattleStore(s=>s.progression)!;
 const status=useBattleStore(s=>s.progressionStatus);
 const pending=useBattleStore(s=>s.progressionCommitPending);
 const error=useBattleStore(s=>s.progressionError);
 const upgrade=useBattleStore(s=>s.upgradeGrowth),respec=useBattleStore(s=>s.respecGrowth),refresh=useBattleStore(s=>s.loadFoundationProgression);
 const saveDoctrine=useBattleStore(s=>s.selectLungeDoctrine);
 const [heroId,setHero]=useState<HeroId>(target?.heroId??'alpha');
 const hero=savedGrowthHero(state.playerGrowth,heroId)!;
 const [preview,setPreview]=useState<Discipline>(hero.discipline??HERO_PATHS[heroId][0]);
 const [selected,setSelected]=useState(target?target.skillId+':'+target.rank:'core');
 const [busy,setBusy]=useState(false),[feedback,setFeedback]=useState('');
 const [confirmReset,setConfirmReset]=useState(false);
 const mutation=useRef(false),dialog=useRef<HTMLElement>(null),scroll=useRef<HTMLDivElement>(null);
 const [compact,setCompact]=useState(()=>typeof window!=="undefined"&&window.innerWidth<=700);
 useEffect(()=>{const resize=()=>setCompact(window.innerWidth<=700);window.addEventListener("resize",resize);return()=>window.removeEventListener("resize",resize);},[]);
 const mapWidth=compact?360:760;
 const nodes=specializationLayout(heroId,ATLAS_CATALOG.nodes,compact),mapHeight=Math.max(...nodes.map(n=>n.y))+110,node=nodes.find(n=>n.id===selected)??nodes[0];
 const points=state.playerGrowth!.earnedPoints-state.playerGrowth!.spentPoints;
 const locked=hasActiveGrowthRun(state)||state.lastHowl?.status==='ACTIVE';
 const offline=status==='error'||!hero;
 const disabled=busy||pending||offline||status==='loading';
 useEffect(()=>{setPreview(hero.discipline??HERO_PATHS[heroId][0]);setSelected('core');setConfirmReset(false);
  if(scroll.current)scroll.current.scrollLeft=(mapWidth-scroll.current.clientWidth)/2;
 },[heroId,hero.discipline]);
 useEffect(()=>{
  const overflow=document.body.style.overflow,focus=document.activeElement as HTMLElement|null;
  const host=document.querySelector<HTMLElement>('#tacticalOpsRoot .t-fill'),inert=host?.inert;
  document.body.style.overflow='hidden';if(host)host.inert=true;dialog.current?.focus();
  return()=>{document.body.style.overflow=overflow;if(host)host.inert=!!inert;focus?.focus();};
 },[]);
 function owned(n:Node){if(n.variant==='blood')return !!hero.bloodScent;if(n.variant==='link')return !!hero.packLink;if(n.variant==='wide')return hero.lungeDoctrine==='wide-v1';if(n.variant==='heavy')return hero.discipline==='pursuer'&&!!hero.ranks['u02-burst']&&!hero.lungeDoctrine;if(n.family==='core'||n.rank===0)return true;if(n.talent)return hero.atlasNodes?.includes(n.id)??false;
  if(n.family==='doctrine')return hero.discipline===n.discipline;return (hero.ranks[n.skillId!]??0)>=(n.rank??99);}
 function reason(n:Node):string{
  if(owned(n))return 'RECORDED';if(offline)return 'OFFLINE';if(locked)return 'ACTIVE RUN';
  if(n.discipline&&hero.discipline&&hero.discipline!==n.discipline&&(Object.keys(hero.ranks).length||hero.atlasNodes?.length))return 'OTHER DOCTRINE';
  if(n.family==='doctrine')return 'AVAILABLE';
  if(n.variant){if(n.variant==='blood'||n.variant==='link'){if(!(n.variant==='blood'?state.bloodScentCostV1:state.packLinkCostV1))return 'UNAVAILABLE';if(!hero.ranks[n.skillId!])return 'PREREQUISITES';return points>=1?'AVAILABLE':'NO POINTS';}
   return state.lungeDoctrineAvailable&&hero.discipline==='pursuer'&&hero.ranks['u02-burst']?'AVAILABLE':'PREREQUISITES';}
  if(n.talent){const t=n.talent;if(hero.discipline!==n.discipline)return 'CHOOSE DOCTRINE';
   if(t.requires.some(id=>!hero.atlasNodes?.includes(id))||t.rankRequirements.some(p=>(hero.ranks[p.skillId]??0)<p.rank))return 'PREREQUISITES';
   return points>=n.cost?'AVAILABLE':'NO POINTS';}
  return getNodeView(heroId,n.skillId!,n.rank!,hero,preview,points,growthPreviewBase(n.skillId!,state),locked).state==='available'?'AVAILABLE':
   getNodeView(heroId,n.skillId!,n.rank!,hero,preview,points,growthPreviewBase(n.skillId!,state),locked).reason;
 }
 async function buy(){
  if(mutation.current||disabled||reason(node)!=='AVAILABLE')return;
  mutation.current=true;setBusy(true);setFeedback('');
  try{if(node.variant==='heavy'||node.variant==='wide'){await saveDoctrine(node.variant==='wide'?'wide-v1':'heavy');}
   else await upgrade(heroId,node.discipline??hero.discipline??preview,node.talent||node.variant||node.family==='doctrine'?node.id:node.skillId!,node.talent||node.variant||node.family==='doctrine'?1:node.rank as 1|2);
   setFeedback('Server state refreshed.');}catch(e){setFeedback(String(e));}finally{setBusy(false);mutation.current=false;}
 }
 async function reset(){if(mutation.current||disabled||locked)return;mutation.current=true;setBusy(true);
  try{await respec(heroId);setConfirmReset(false);}finally{setBusy(false);mutation.current=false;}}
 const familyFile:Record<string,string>={active:'active_skill',upgrade:'active_skill',doctrine:'doctrine',passive:'passive_talent',mutation:'skill_mutation',synergy:'synergy',capstone:'capstone'};
 const picture=(n:Node)=>n.variant?root+'variants/atlas_variant_'+({blood:'blood_scent',link:'pack_link',heavy:'heavy_lunge',wide:'wide_lunge'}[n.variant])+'_v1.webp':n.family==='core'?UNIT_DEFS[heroId].portrait:n.family==='capstone'?root+'capstones/atlas_capstone_'+n.discipline+'_v1.webp':
  n.family==='doctrine'?root+'capstones/atlas_capstone_'+n.discipline+'_v1.webp':tacticalActionImageForSkill(n.skillId??HERO_SKILLS[heroId][0]);
 return createPortal(<section className="sav3" role="dialog" aria-modal="true" aria-label="Signal Atlas specialization network" tabIndex={-1} ref={dialog}
  onKeyDown={e=>{if(e.key==='Escape')onClose();if(e.key==='Tab'){const list=[...dialog.current!.querySelectorAll<HTMLElement>('button:not(:disabled),[tabindex="0"]')];const first=list[0],last=list.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
  <style>{css}</style><header><div><small>SIGNAL ATLAS V3</small><h2>{HERO_TITLES[heroId]} · SPECIALIZATION</h2></div><button onClick={onClose} aria-label="Close Signal Atlas">✕</button></header>
  <nav aria-label="Heroes">{(Object.keys(HERO_PATHS) as HeroId[]).map(id=><button key={id} aria-pressed={heroId===id} onClick={()=>setHero(id)}>{HERO_TITLES[id]}</button>)}<strong>{points} POINTS</strong></nav>
  <div className="sav3-hint">{locked?'Accepted mission frozen · finish it before changing your build.':'Drag to explore · tap a node to inspect its requirements and effect.'}</div>
  <div className="sav3-workspace"><div className="sav3-scroll" ref={scroll} tabIndex={0} aria-label="Scrollable specialization network"><div className={`sav3-map ${compact?"compact":""}`} style={{width:mapWidth,height:mapHeight}}>
   {ATLAS_SECTORS[heroId].map((sector,i)=><div key={sector.id} className="sav3-sector" style={{left:compact?90+i*180:190+i*380,top:465}}>{sector.title}</div>)}
   <svg width={mapWidth} height={mapHeight} aria-hidden="true">{nodes.flatMap(n=>n.requires.map(id=>{const p=nodes.find(p=>p.id===id);return p?<path key={n.id+id} d={`M ${p.x} ${p.y} C ${p.x} ${(p.y+n.y)/2}, ${n.x} ${(p.y+n.y)/2}, ${n.x} ${n.y}`} className={owned(n)?'owned':''}/>:null;}))}</svg>
   {nodes.map(n=><button key={n.id} className={`sav3-node ${n.family} ${owned(n)?'owned':reason(n)==='AVAILABLE'?'available':'locked'} ${selected===n.id?'selected':''}`}
    style={{left:n.x,top:n.y,"--sav3-state":`url("${root}ui/identity/atlas_state_${owned(n)?"owned":reason(n)==="AVAILABLE"?"available":"locked"}_v1.svg")`,backgroundImage:`url("${root+(n.family==='core'?'frames/atlas_combat_core_bezel_v2.webp':'frames/atlas_node_'+familyFile[n.family]+'_v1.webp')}")`} as CSSProperties}
    aria-label={`${n.title}: ${reason(n)}`} aria-pressed={selected===n.id} onClick={()=>{setSelected(n.id);if(n.discipline)setPreview(n.discipline);setFeedback('');}}>
    <img src={picture(n)} alt="" onError={e=>{e.currentTarget.hidden=true;}}/><span>{n.title}</span><i>{owned(n)?'✓':n.cost?`${n.cost} PT`:'BASE'}</i>
   </button>)}
  </div></div>
  <aside className="sav3-inspector" aria-live="polite"><small>{node.family.toUpperCase()} · {reason(node)}</small><h3>{node.title}</h3><p>{node.description}</p>
   {!!node.talent&&<p className="sav3-requires">Requires: {[...node.talent.requires.map(id=>nodes.find(n=>n.id===id)?.title??id),...node.talent.rankRequirements.map(p=>getSkill(p.skillId).name+' rank '+p.rank)].join(' + ')}</p>}
   {node.rank!==undefined&&node.rank>0&&<p>{getNodeView(heroId,node.skillId!,node.rank,hero,preview,points,growthPreviewBase(node.skillId!,state),locked).changes.join(' · ')}</p>}
   {!hero.discipline&&node.family==='upgrade'&&<label>Doctrine <select value={preview} onChange={e=>setPreview(e.target.value as Discipline)}>{HERO_PATHS[heroId].map(p=><option key={p}>{p}</option>)}</select></label>}
   <button disabled={disabled||reason(node)!=='AVAILABLE'} onClick={buy}>{busy?'SAVING…':owned(node)?'RECORDED':node.cost?`RECORD · ${node.cost} POINT${node.cost>1?'S':''}`:node.variant?'SELECT VARIANT':'SELECT DOCTRINE'}</button>
   <p className="sav3-status">{error||feedback}</p><button onClick={()=>refresh()} disabled={busy}>Refresh server state</button>
   <button disabled={disabled||locked||!!hero.respecUsed||!Object.keys(hero.ranks).length} onClick={()=>setConfirmReset(!confirmReset)}>One-time reset · refund this hero</button>
   {confirmReset&&<div><p>Refund all ranks and Atlas talents for {HERO_TITLES[heroId]}? This consumes the existing one-time reset.</p><button onClick={reset} disabled={disabled}>Confirm reset</button><button onClick={()=>setConfirmReset(false)}>Cancel</button></div>}
   {onOpenMastery&&<button onClick={onOpenMastery}>Pack Mastery</button>}
  </aside></div>
 </section>,document.body);
}
