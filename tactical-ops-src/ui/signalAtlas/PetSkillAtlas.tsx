import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {CombatUnit} from "../../combat/types";
import {unitSkills} from "../../combat/skills";
import {PERMANENT_SKILL_VARIANTS, type PermanentSkillId,permanentSkill} from "../../data/permanentSkillCatalog";
import {CanonicalUnitPortrait} from "../PlayerIdentity";
import {tacticalActionImageForSkill} from "../tacticalActionIcons";
import {PermanentSkillControls,permanentNodeState,usePermanentSkillProjection} from "./PermanentSkillControls";
import {SkillGeometryPreview} from "./SkillGeometryPreview";
import {useBattleStore} from "../../store/battleStore";
import {UNIT_DEFS} from "../../data/units";
import type {HeroId} from "../../data/playerGrowth";
import {getSkill} from "../../data/skills";
import {masteryRecord} from "../../data/packMastery";
import {permanentSkillsEnabled} from "../../data/permanentSkillSpecializations";
import {HERO_TITLES} from "./model";
import css from "./specializationAtlas.css?raw";

type Props={unit:CombatUnit;petRole:string|null;onOpenMastery:()=>void;onOpenLoadout:()=>void;onOpenHero?:(id:HeroId)=>void;readOnly?:boolean;initialPermanentSkill?:PermanentSkillId};
/** An actual equipped companion's existing actions and server-authorized
 * permanent alternatives; no synthetic progression branch or loan data. */
export function PetSkillAtlas({unit,petRole,onOpenMastery,onOpenLoadout,onOpenHero,readOnly=false,initialPermanentSkill}:Props){
 const state=useBattleStore(s=>s.progression);
 const projection=usePermanentSkillProjection();
 const currentSkills=unitSkills(unit);
 const skills=currentSkills.map(skill=>{const v=permanentSkill(skill.id);return v?getSkill(v.baseId):skill;});
 const confirmedMastery=state?.packMastery?.[unit.id];
 const mastery=masteryRecord(state?.packMastery,unit.id);
 const masteryComplete=!!confirmedMastery&&mastery.progress>=8;
 const isCurrent=(id:string)=>currentSkills.some(s=>s.id===id);

 const variants=permanentSkillsEnabled(state)?PERMANENT_SKILL_VARIANTS.filter(v=>v.owner===petRole+"-pet"&&(v.wave===1||state?.skillSpecializationsWave2Available===true||projection?.entries.some(e=>e.unitId===unit.id&&e.skillId===v.id))):[];
 const [selected,setSelected]=useState<string>(initialPermanentSkill??skills[0]?.id??"core");
 const [details,setDetails]=useState(!!initialPermanentSkill);
 const dialog=useRef<HTMLElement>(null);const scroll=useRef<HTMLDivElement>(null);
 const selectedSkill=skills.find(s=>s.id===selected);
 const selectedVariant=variants.find(v=>v.id===selected);
 const current=selectedVariant?.skill??selectedSkill;
 const row=(id:string)=>projection?.entries.find(e=>e.unitId===unit.id&&e.skillId===id);
 const displayState=(id:string)=>{const e=row(id);return e?.equipped?"owned is-equipped":e?.owned?"owned":e?.eligible?"available":"locked";};
 useEffect(()=>{
  const root=document.querySelector<HTMLElement>("#tacticalOpsRoot .t-fill"), old=root?.inert,overflow=document.body.style.overflow,focus=document.activeElement as HTMLElement|null;
  if(root)root.inert=true;document.body.style.overflow="hidden";dialog.current?.focus();
  return()=>{if(root)root.inert=!!old;document.body.style.overflow=overflow;focus?.focus()};
 },[]);
 
 const nodeTitle=(id:string)=>id.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
 function focusNode(id:string){const el=scroll.current;if(!el)return;const node=[...el.querySelectorAll<HTMLElement>("[data-pet-node]")].find(n=>n.dataset.petNode===id);if(node){const top=node.offsetTop;el.scrollTo({top:Math.max(0,top-el.clientHeight/2)});}}
 useEffect(()=>{if(initialPermanentSkill)requestAnimationFrame(()=>focusNode(initialPermanentSkill))},[initialPermanentSkill]);
 const onSelect=(id:string)=>{setSelected(id);setDetails(true);requestAnimationFrame(()=>focusNode(id));};
 return createPortal(<section ref={dialog} tabIndex={-1} role="dialog" aria-label="Companion Skill Tree" aria-modal="true" className="sav3 sav3-pet" data-tactical-escape-owner
 onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();onOpenLoadout();return;}if(e.key==="Tab"){const buttons=[...dialog.current!.querySelectorAll<HTMLElement>("button:not(:disabled),[tabindex='0']")].filter(el=>el.getClientRects().length>0);if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0]?.focus()}}}}>
  <style>{css}</style>
  <header className="sav3-header"><button className="sav3-icon-button sav3-return" aria-label="Back to Squad" onClick={onOpenLoadout}>←</button><div><h2>Skill Tree</h2></div></header>
  {onOpenHero&&<nav aria-label="Heroes">{(["alpha","ally-02","ally-03"] as const).map(id=><button key={id} aria-pressed={false} onClick={()=>onOpenHero(id)}><CanonicalUnitPortrait className="sav3-portrait" unitId={id} fallbackUrl={UNIT_DEFS[id].portrait}/><span>{HERO_TITLES[id]}</span></button>)}<button aria-pressed={true} aria-label={"PET · "+unit.name}><CanonicalUnitPortrait className="sav3-portrait" unitId={unit.id} fallbackUrl={unit.portrait}/><span>PET</span></button></nav>}
  <div className="sav3-buildbar"><div><strong>{unit.name??"Companion"}</strong><span>{petRole??"Companion"}</span></div><button className="sav3-mastery-link" onClick={onOpenMastery}>Mastery</button></div>
  <div className="sav3-workspace"><div className="sav3-graph"><div className="sav3-scroll" ref={scroll} tabIndex={0} aria-label="Scrollable companion skill tree">
   <div className="sav3-pet-world"><div className="sav3-world-art" aria-hidden="true"/>
    <button className="sav3-node core owned" data-pet-node="core" style={{left:"50%",top:90}} onClick={()=>onSelect("core")}><CanonicalUnitPortrait unitId={unit.id} fallbackUrl={unit.portrait} className="sav3-portrait"/><span className="sav3-node-title">Combat Core</span></button>
    <svg className="sav3-pet-edges" viewBox="0 0 360 535" preserveAspectRatio="none" aria-hidden="true">
     {skills.map((s,i)=>{const x=360*(i+1)/(skills.length+1);return <path key={s.id} d={`M180 156 Q180 190 ${x} 216`} stroke="#79dbe1" strokeWidth="3" fill="none"/>})}
     {variants.length>0&&<path d="M180 156 Q26 185 26 292 Q26 330 180 330" stroke="#79dbe1" strokeWidth="2" fill="none"/>}
     {variants.map((v,i)=>{return <path key={v.id} d={`M180 350 V 446`} stroke={row(v.id)?.owned?"#79dbe1":row(v.id)?.eligible?"#f0c676":"#3e4b4e"} strokeWidth="3" fill="none"/>})}
    </svg>
    {skills.map((s,i)=><button key={s.id} data-pet-node={s.id} className={`sav3-node active owned ${isCurrent(s.id)?"is-equipped":""}`} style={{left:(100*(i+1)/(skills.length+1))+"%",top:216}} aria-label={s.name+(isCurrent(s.id)?" Equipped":" Owned")} onClick={()=>onSelect(s.id)}><img src={tacticalActionImageForSkill(s.id)??undefined} alt=""/><span className="sav3-node-title">{nodeTitle(s.name)}</span><i className="sav3-node-state">{isCurrent(s.id)?"◆":"✓"}</i></button>)}
    {variants.length>0&&<button className={`sav3-node doctrine ${masteryComplete?"owned":"locked"}`} style={{left:"50%",top:330}} onClick={onOpenMastery} aria-label={`Foundation Mastery ${confirmedMastery?mastery.progress:"unconfirmed"}/8`}><span className="sav3-mastery-emblem">◇</span><span className="sav3-node-title">Mastery {confirmedMastery?mastery.progress+"/8":""}</span><i className="sav3-node-state">{masteryComplete?"✓":"▣"}</i></button>}
    {variants.map((v,i)=><button key={v.id} data-pet-node={v.id} className={`sav3-node mutation ${displayState(v.id)}`} style={{left:"50%",top:446+i*105}} aria-label={v.name+" "+permanentNodeState(row(v.id))} onClick={()=>onSelect(v.id)}><img src={tacticalActionImageForSkill(v.id)??undefined} alt=""/><span className="sav3-node-title">{nodeTitle(v.name)}</span><i className="sav3-node-state">{row(v.id)?.equipped?"◆":row(v.id)?.owned?"✓":row(v.id)?.eligible?"+":"▣"}</i></button>)}
   </div>
  </div><div className="sav3-map-tools"><div className="sav3-legend"><span className="equipped">◆ Equipped</span><span>✓ Owned</span><span className="available">＋ Available</span><span className="locked">▣ Locked</span></div></div></div>
  <aside className={`sav3-inspector ${details?"expanded":"collapsed"}`}><button className="sav3-inspector-toggle" aria-expanded={details} onClick={()=>setDetails(v=>!v)}>{current&&<img src={tacticalActionImageForSkill(current.id)??undefined} alt=""/>}<span className="sav3-inspector-heading"><small>{current?.slot??"Companion"}</small><strong>{current?nodeTitle(current.name):"Combat Core"}</strong></span><span className="sav3-chevron">{details?"⌄":"⌃"}</span></button>
    <div className="sav3-detail">{current&&!selectedVariant&&<p className="sav3-effect">{current.desc}</p>}{selectedVariant?<><PermanentSkillControls unitId={unit.id} skillId={selectedVariant.id} readOnly={readOnly} compact/><button className="sav3-mastery-link" onClick={onOpenMastery}>View Mastery requirements</button></>:current?<><SkillGeometryPreview skill={current}/>{!isCurrent(current.id)&&<small>Base definition. Your saved Mastery can modify this action; see Loadout.</small>}</>:<p className="sav3-effect">Your equipped companion's combat actions and eligible specializations.</p>}</div>
  </aside></div>
 </section>,document.body);
}
