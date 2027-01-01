import {CanonicalUnitPortrait} from "./PlayerIdentity";
import type {PlayerIdentity} from "../host/identity";
/** Read-only debrief for a completed defense. No progression or score writes.
 * Same view consumed by app training and standalone challenge. */
import {useMemo,useState} from "react";
import {ArrowRight, Award, Crosshair, Heart, Shield, Swords, Users} from "lucide-react";
import type {RTDefenseView} from "../combat/realtimeDefense";
import type {CombatUnit} from "../combat/types";
import {getSkill} from "../data/skills";

export const defenseResultsV2Enabled=()=>typeof window!=="undefined"&&(window as Window&{__AH_DEFENSE_RESULTS_V2__?:boolean}).__AH_DEFENSE_RESULTS_V2__!==false;
export type DefenseResultsProgress={stage:number;total:number;cleared:number;name:string;score:number;best:number;stageScore:number;terminal:boolean;chapter?:string;checkpoint?:boolean;checkpointOrigin?:number;endless?:boolean};
type Action={label:string;onClick:()=>void;disabled?:boolean};
export type DefenseResultsProps={
 view:RTDefenseView;kit:CombatUnit[];integrityMax:number;label:string;progress?:DefenseResultsProgress;identity?:PlayerIdentity;
 primary:Action;secondary?:Action;checkpoint?:Action;strongholdCheckpoint?:Action;checkpoints?:Action[];fullGame?:boolean;bestLabel?:string;
};
const RENAISSANCE_DEBRIEF_CSS=`/* Renaissance debrief: single mission report, not a grid of dashboard cards.
   This CSS mounts with the result screen only; no additional simulation observers. */
#tacticalOpsRoot .dr-screen{--dr-accent:#f0c676;--dr-edge:#97754b;--dr-surface:#101d25;--dr-text:#eee7d7;gap:9px;padding:12px;color:var(--dr-text);border:1px solid #97754b;border-radius:3px;background:#09131b;box-shadow:0 10px 24px #0007;animation:none}
#tacticalOpsRoot .dr-screen[data-outcome=defeat]{--dr-accent:#eaaa98;--dr-edge:#a66d63}
#tacticalOpsRoot .dr-head{border-bottom:1px solid #97754b;padding-block:5px 10px;gap:11px}
#tacticalOpsRoot .dr-emblem{background:#192527;color:var(--dr-accent);border-color:var(--dr-edge);clip-path:polygon(14% 0,86% 0,100% 14%,100% 86%,86% 100%,14% 100%,0 86%,0 14%)}
#tacticalOpsRoot .dr-title h2{font-family:Georgia,serif;font-size:clamp(21px,5.8vw,28px);line-height:1.05;font-weight:700;letter-spacing:.02em;color:var(--dr-accent)}
#tacticalOpsRoot .dr-kicker{color:#aebfc5;letter-spacing:.06em}
#tacticalOpsRoot .dr-title p{color:#bcc6c6;font-size:12px}
#tacticalOpsRoot .dr-score{gap:0;border-bottom:1px solid #405461;padding-bottom:8px}
#tacticalOpsRoot .dr-score>div{padding:4px 7px;background:transparent;border:0;border-radius:0}
#tacticalOpsRoot .dr-score>div+div{border-left:1px solid #405461;padding-left:12px}
#tacticalOpsRoot .dr-score strong{font-size:clamp(21px,6.2vw,29px);color:#f0c676}
#tacticalOpsRoot .dr-score small,#tacticalOpsRoot .dr-foot{color:#b2bfc1}
#tacticalOpsRoot .dr-progress{gap:2px}
#tacticalOpsRoot .dr-progress i.done{background:#79dbe1}
#tacticalOpsRoot .dr-progress i.failed{background:#d77770}
#tacticalOpsRoot .dr-totals{gap:0;border-bottom:1px solid #405461;padding-bottom:9px}
#tacticalOpsRoot .dr-totals>div{background:transparent;border-radius:0;padding:4px 6px}
#tacticalOpsRoot .dr-totals>div+div{border-left:1px solid #405461;padding-left:10px}
#tacticalOpsRoot .dr-totals span,#tacticalOpsRoot .dr-score span{color:#bfcacc;font-size:9px;letter-spacing:.04em}
#tacticalOpsRoot .dr-totals strong{color:#eee7d7}
#tacticalOpsRoot .dr-track{background:#263944}
#tacticalOpsRoot .dr-track i{background:#79dbe1}
#tacticalOpsRoot .dr-roster{gap:0}
#tacticalOpsRoot .dr-roster-heading{border-bottom:1px solid #405461;color:#f0c676;padding:6px 1px}
#tacticalOpsRoot .dr-unit{border:0;border-bottom:1px solid #263944;border-radius:0;background:transparent;padding:6px 0;gap:8px}
#tacticalOpsRoot .dr-unit img{border:1px solid #405461;border-radius:2px}
#tacticalOpsRoot .dr-unit-info strong{color:#eee7d7}
#tacticalOpsRoot .dr-unit-info small{color:#79dbe1}
#tacticalOpsRoot .dr-unit-metrics span{background:#17262d;border-radius:1px;color:#c8d6d7;white-space:normal;overflow-wrap:normal}
#tacticalOpsRoot .dr-tip{background:#142025;border-left:2px solid var(--dr-edge);padding:6px 8px}
#tacticalOpsRoot .dr-tip p{color:#ccd4d2}
#tacticalOpsRoot .dr-actions{gap:5px}
#tacticalOpsRoot .dr-actions .dr-continue{min-height:44px;background:#30281b;color:#f0c676;border:1px solid #f0c676;border-radius:3px;box-shadow:inset 0 -2px #97754b;font-weight:800;letter-spacing:.03em}
#tacticalOpsRoot .dr-actions.dr-primary-action{grid-template-columns:1fr}
#tacticalOpsRoot .dr-actions.dr-secondary-actions{grid-template-columns:repeat(auto-fit,minmax(min(125px,100%),1fr))}
#tacticalOpsRoot .dr-actions .dr-secondary{background:#14232b;color:#eee7d7;border:1px solid #405461;border-radius:3px;min-height:44px;letter-spacing:.02em}
#tacticalOpsRoot .dr-details summary{display:list-item;box-sizing:border-box;min-height:44px;padding-block:14px;color:#eee7d7;letter-spacing:.03em}
#tacticalOpsRoot .dr-details{border-color:#405461}
@media(max-width:320px){#tacticalOpsRoot .dr-screen{padding:8px;gap:7px}#tacticalOpsRoot .dr-unit-metrics{font-size:9px;grid-template-columns:repeat(4,minmax(0,1fr))}}`;
const fmt=(n:number)=>n.toLocaleString("en-US");
function classifyCasts(casts:Record<string,number>){
 let control=0,support=0,offense=0;
 for(const [id,count] of Object.entries(casts)){
  let skill;try{skill=getSkill(id)}catch{continue}
  if(!skill)continue;
  if(skill.effects.some(e=>e.kind==="damage"||e.status==="BLEED"))offense+=count;
  if(skill.effects.some(e=>e.status==="ATK_DOWN"||e.status==="DEF_DOWN"||e.status==="SPD_DOWN"))control+=count;
  if(skill.effects.some(e=>e.kind==="heal"||e.status==="ATK_UP"||e.status==="DEF_UP"||e.status==="SPD_UP"||(e.status==="GUARD"||e.status==="PACK_GUARDIAN")))support+=count;
 }
 return {control,support,offense};
}
function debriefTip(view:RTDefenseView,kit:CombatUnit[]){
 const failed=kit.find(u=>!(view.contributions[u.id]&&Object.values(view.contributions[u.id].casts).some(n=>n>0)));
 if(failed&&view.battle.units.some(v=>v.id===failed.id&&v.defeated))return {title:"Protect your defender",copy:failed.name+" was defeated without a recorded cast. Try a safer position with allied support."};
 if(failed&&failed.skillIds.some(id=>id==="pet-pack-guardian-v1"||id==="pet-pack-guardian-training-v1"))return {title:"Keep protection relevant",copy:failed.name+" recorded no casts. Pack Guardian only prepares against a qualifying incoming hit on a nearby ally; otherwise cover a route for basic attacks."};
 if(failed)return {title:view.stopped===view.total?"Room to refine":"Engage the lanes",copy:failed.name+" recorded no casts. Try a position that covers an enemy route or allied support targets."};
 const weak=kit.find(u=>view.battle.units.some(v=>v.id===u.id&&(v.defeated||v.hp/v.maxHp<.35)));
 if(weak)return {title:"Protect the squad",copy:weak.name+" was heavily damaged. Keep defenders within support range and reduce exposure to hostile attacks."};
 const wave=[...view.waveResults].sort((a,b)=>b.breaches-a.breaches)[0];
 if(wave?.breaches>0)return {title:"Reinforce the breakthrough",copy:"Wave "+wave.wave+" caused "+wave.breaches+" breach"+(wave.breaches===1?"":"es")+". Cover more of its incoming routes before the next defense."};
 if(view.stopped===view.total)return {title:"Hold the line",copy:"Every hostile was stopped. Keep the formation's overlapping attack and support ranges in your next deployment."};
 return {title:"Adapt your formation",copy:"Inspect the wave report and move defenders toward the routes with the lowest stop rates."};
}

export function DefenseResultsExperience({view,kit,integrityMax,label,progress,primary,secondary,checkpoint,strongholdCheckpoint,checkpoints,fullGame,bestLabel="PERSONAL BEST",identity}:DefenseResultsProps){
 const victory=view.status==="VICTORY",cleared=victory&&progress?.terminal&&progress.cleared===progress.total;
 const tip=useMemo(()=>debriefTip(view,kit),[view,kit]);
 const [detailsOpen,setDetailsOpen]=useState(false);
 const title=cleared?"CHALLENGE CLEARED":victory?"RELAY SECURED":"DEFENSE LOST";
 const standing=kit.filter(u=>view.battle.units.some(v=>v.id===u.id&&!v.defeated&&v.hp>0)).length;
 const remainingPct=Math.max(0,Math.min(100,view.integrity/integrityMax*100));
 return <section className="dr-screen" data-outcome={victory?"victory":"defeat"} aria-label="Squad Defense debrief"><style>{RENAISSANCE_DEBRIEF_CSS}</style>
  <header className="dr-head">
   <div className="dr-emblem">{victory?<Shield aria-hidden="true" size={29}/>:<Swords aria-hidden="true" size={29}/>}</div>
   <div className="dr-title"><span className="dr-kicker">{progress?("STAGE "+progress.stage+"/"+(progress.endless?"∞":progress.total)+" · "+progress.name+(progress.chapter?" · "+progress.chapter:"")):label}</span><h2>{title}</h2><p>{victory?"Relay defended":view.integrity<=0?"Relay breached":(view.reason??"Operation ended")} · {(view.elapsedMs/1000).toFixed(1)}s</p></div>
  </header>
  {progress?<div className="dr-score">
   <div><span>{progress.checkpoint?"CHECKPOINT SCORE":"RUN SCORE"}</span><strong>{fmt(progress.score)}</strong><small>+{fmt(progress.stageScore)} this stage</small></div>
   <div><span><Award aria-hidden="true" size={13}/> {bestLabel}</span><strong>{fmt(progress.best)}</strong><small>{!fullGame?"Session · ":""}{progress.checkpoint?progress.cleared-(progress.checkpointOrigin??10):progress.cleared}{progress.endless?"":"/"+(progress.checkpoint?progress.total-(progress.checkpointOrigin??10):progress.total)} stages cleared</small></div>
  </div>:null}
  {progress&&!progress.endless?<div className="dr-progress" aria-label={progress.cleared+" of "+progress.total+" stages cleared"}>{Array.from({length:progress.total},(_,i)=><i key={i} className={progress.checkpoint&&i<(progress.checkpointOrigin??10)?"":i<progress.cleared?"done":i===progress.stage-1&&progress.terminal?"failed":""}/>)}</div>:null}
  <div className="dr-totals">
   <div><span><Shield aria-hidden="true"/> RELAY</span><strong>{view.integrity}<small>/{integrityMax}</small></strong><div className="dr-track"><i style={{width:remainingPct+"%"}}/></div></div>
   <div><span><Crosshair aria-hidden="true"/> STOPPED</span><strong>{view.stopped}<small>/{view.total}</small></strong><div className="dr-track"><i style={{width:Math.max(0,Math.min(100,view.stopped/view.total*100))+"%"}}/></div></div>
   <div><span><Swords aria-hidden="true"/> BREACHES</span><strong className={view.breaches?"dr-loss":""}>{view.breaches}</strong><small>{view.breaches?"Relay damage":"Clean defense"}</small></div>
  </div>
  <div className="dr-actions dr-primary-action">
   <button className="t-btn t-btn-primary dr-continue" onClick={primary.onClick} disabled={primary.disabled}>{primary.label}<ArrowRight aria-hidden="true" size={19}/></button>
  </div>
  <div className="dr-roster" aria-label="Squad performance">
   <div className="dr-roster-heading"><span><Users aria-hidden="true" size={15}/> SQUAD PERFORMANCE</span><small>{standing}/{kit.length} standing</small></div>
   {kit.map(u=>{
    const c=view.contributions[u.id]??{casts:{},directDamage:0,statusApplications:0,directStops:0,effectiveHeal:0,guardianSaved:0};
    const end=view.battle.units.find(v=>v.id===u.id);
    const ratio=end?Math.max(0,Math.min(1,end.hp/end.maxHp)):0;
    const {control,support}=classifyCasts(c.casts);
    return <article key={u.id} className="dr-unit">
     <CanonicalUnitPortrait unitId={u.defId} fallbackUrl={u.portrait||u.sprite} identity={identity} loan={!identity}/>
     <div className="dr-unit-info"><div><strong>{u.name}</strong><small><Heart aria-hidden="true" size={10}/> {Math.round(ratio*100)}%</small></div><div className="dr-unit-metrics">
      <span>{fmt(c.directDamage)} DMG</span><span>{c.directStops} STOP</span><span>{control} CTRL</span><span>{support} SUP</span>{(c.effectiveHeal??0)>0?<span>{fmt(c.effectiveHeal??0)} HEAL</span>:null}{(c.guardianSaved??0)>0?<span>{fmt(c.guardianSaved??0)} BLOCKED</span>:null}
     </div></div>
    </article>
   })}
  </div>
  <aside className="dr-tip"><strong>{tip.title}</strong><p>{tip.copy}</p></aside>

  <div className="dr-actions dr-secondary-actions">
   {checkpoints?.map(a=><button key={a.label} className="t-btn dr-secondary" onClick={a.onClick}>{a.label}</button>)}
   {strongholdCheckpoint?<button className="t-btn dr-secondary" onClick={strongholdCheckpoint.onClick}>{strongholdCheckpoint.label}</button>:null}
   {checkpoint?<button className="t-btn dr-secondary" onClick={checkpoint.onClick}>{checkpoint.label}</button>:null}
   {secondary?<button className="t-btn dr-secondary" onClick={secondary.onClick} disabled={secondary.disabled}>{secondary.label}</button>:fullGame?<a className="t-btn dr-secondary dr-action-link" href="https://app.alphahusky.win" target="_blank" rel="noopener noreferrer" aria-label="Explore the full Alpha Husky">FULL GAME</a>:null}
  </div>
  <details className="dr-details" onToggle={e=>setDetailsOpen(e.currentTarget.open)}><summary>Combat report</summary>
   {detailsOpen?<>
   <div className="dr-wave-list">{view.waveResults.map(w=><span key={w.wave}><b>Wave {w.wave}</b> {w.stopped}/{w.total} stopped · {w.breaches} breaches</span>)}</div>
   {kit.map(u=>{const c=view.contributions[u.id];if(!c)return null;return <div className="dr-detail-unit" key={u.id}><b>{u.name}</b><p>{Object.entries(c.casts).map(([id,n])=>{let name=id;try{name=getSkill(id)?.name??id}catch{}return name+" ×"+n}).join(" · ")||"No casts recorded"}</p><small>{c.statusApplications} status applications · {c.directStops} direct stops{c.effectiveHeal? " · "+fmt(c.effectiveHeal)+" effective healing":""}{c.guardianBlocked?" · "+c.guardianBlocked+(c.guardianBlocked===1?" hit":" hits")+" mitigated ("+fmt(c.guardianSaved??0)+" damage prevented)":""}{c.guardianCanceled?" · "+c.guardianCanceled+" protections unused/canceled":""}</small></div>})}
   <p>DMG and STOP are direct combat events; damage-over-time stops are not attributed here. CTRL and SUP count control and support skill casts, not affected targets. HEAL and BLOCKED count confirmed effective healing and Guardian damage prevented.</p>
   {progress?<p>100 pts per enemy stopped · 10,000 per cleared stage · Relay and squad survival bonus on victory. Identical stage schedule for all players.</p>:<p>Training results only. No account progress or loot recorded.</p>}
   </>:null}
  </details>
  {fullGame&&secondary?<a className="dr-full-game" href="https://app.alphahusky.win" target="_blank" rel="noopener noreferrer">Explore the full Alpha Husky <ArrowRight aria-hidden="true" size={13}/></a>:null}
  <small className="dr-foot">{fullGame?"No sign-in or wallet required.":"Session only · No rewards or account progress."}</small>
 </section>
}
