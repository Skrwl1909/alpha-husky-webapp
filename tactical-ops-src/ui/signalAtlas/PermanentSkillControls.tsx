import {useEffect,useState} from "react";
import {useBattleStore} from "../../store/battleStore";
import {PERMANENT_SKILL_VARIANTS,permanentSkill,type PermanentSkillId} from "../../data/permanentSkillCatalog";
import {confirmedPermanentAction,permanentSkillsEnabled,permanentProtocol,type PermanentAction,type PermanentChoice,type PermanentEntry} from "../../data/permanentSkillSpecializations";
import {hasActiveGrowthRun} from "./model";
import {tacticalActionImageForSkill} from "../tacticalActionIcons";
import {SkillGeometryPreview} from "./SkillGeometryPreview";
import {skillEffectView} from "../skillEffectView";

export function permanentNodeState(entry:PermanentEntry|undefined):string{
 if(!entry)return "LOCKED";
 if(entry.equipped)return "EQUIPPED";
 if(entry.owned)return entry.eligible?"OWNED":"OWNED · LOCKED";
 return entry.eligible?"AVAILABLE TO UNLOCK":"LOCKED"
}
export function usePermanentSkillProjection(){
 const state=useBattleStore(s=>s.progression),read=useBattleStore(s=>s.readPermanentSkillChoices);
 const enabled=permanentSkillsEnabled(state),revision=state?.revision,protocol=permanentProtocol(state)||1;
 const p=state?.skillSpecializationsV1;
 useEffect(()=>{if(enabled&&revision!==undefined&&(p?.revision!==revision||p.version!==protocol))void read()},[enabled,revision,p?.revision,p?.version,protocol,read]);
 return enabled&&p&&p.revision===revision&&p.version===protocol?p:undefined
}
/** Native graph inspector or existing skill lane; no new modal or progression panel. */
export function PermanentSkillControls({unitId,skillId,readOnly=false,inline=false,compact=false}:{unitId:string;skillId:PermanentSkillId;readOnly?:boolean;inline?:boolean;compact?:boolean}){
 const projection=usePermanentSkillProjection(),select=useBattleStore(s=>s.selectPermanentSkill);
 const state=useBattleStore(s=>s.progression),pending=useBattleStore(s=>s.progressionCommitPending||s.busy||s.progressionStatus!=="ready"||!!s.progressionError||!!s.siegePractice||!!s.squadDefense||!!s.lastHowl||!!s.replayRun||s.screen!=="war-table");
 const [feedback,setFeedback]=useState("");
 if(!permanentSkillsEnabled(state))return null;
 const data=permanentSkill(skillId);if(!data)return null;
 const row=projection?.entries.find(e=>e.unitId===unitId&&e.skillId===skillId);
 if(!row&&!state?.skillSpecializationsWave2Available&&data.wave===2)return null;
 const blocked=readOnly||pending||hasActiveGrowthRun(state)||state?.lastHowl?.status==="ACTIVE"||!projection;
 const direct=state?.personalSquadDefenseV1===true&&(window as Window&{__AH_CANONICAL_SQUAD_MANAGER_V1__?:boolean}).__AH_CANONICAL_SQUAD_MANAGER_V1__!==false;
 const action:PermanentAction=row?.owned?"equip":"unlock";
 const can=!blocked&&!!projection&&confirmedPermanentAction(projection,action,unitId,skillId,data.slot);
 const choose=async(a:PermanentAction,c:PermanentChoice)=>setFeedback(await select(a,unitId,c,data.slot)?"Account loadout saved.":"Change not confirmed.");
 const description=skillEffectView(data.skill,undefined);
 if(compact)return <div className="sav3-permanent" data-permanent-skill={skillId} aria-label={data.name+" specialization"}>
  <SkillGeometryPreview skill={data.skill}/>
  <small className="sav3-permanent-requirement">{data.requirement}</small>
  {row?.owned&&!row.eligible?<small>Owned · currently unavailable. Your unlock is retained.</small>:null}
  <button className="sav3-primary" type="button" disabled={!can||!!row?.equipped} onClick={()=>void choose(action,skillId)}>{row?.equipped?"✓ EQUIPPED":!row?.eligible?"REQUIREMENTS":row?.owned?"EQUIP":"UNLOCK"}</button>
  <p>{data.tradeoff}</p>
  {feedback&&<small role="status">{feedback}</small>}
 </div>;
 return <div data-permanent-skill={skillId} aria-label={data.name+" specialization"} style={{padding:6,border:"1px solid #3b5764",borderRadius:5,display:"grid",gap:5,minWidth:0,overflowWrap:"anywhere"}}>
  {inline&&<strong><img src={tacticalActionImageForSkill(skillId)||""} alt="" width={24} height={24}/>{data.name}</strong>}
  <small style={{color:row?.eligible?"#9fe0d8":"#d9c39a"}}>{permanentNodeState(row)} · {data.requirement} · 0 additional points</small>
  <p style={{margin:0}}>{data.tradeoff}</p><div className="sav3-deltas"><span>{description.geometry}</span><span>Cooldown {data.skill.cooldownMax} turns / {data.skill.realtime?.cooldown}s</span></div>
  <small>Replaces {data.slot}. Base restores your previous upgrade choices.</small>
  <small>Applies to compatible operations started with this loadout.</small>
  {row?.owned&&!row.eligible?<small>Owned · currently unavailable. Your unlock is retained.</small>:row?.owned&&direct?<small>{row.equipped?"Equipped · change from Squad Loadout.":"Unlocked · equip from the matching Squad Loadout slot."}</small>:row?.equipped?<button type="button" className="t-btn" disabled={blocked} onClick={()=>void choose("equip","base")}>RESTORE BASE</button>:<button type="button" className="t-btn" disabled={!can} onClick={()=>void choose(action,skillId)}>{row?.owned?"EQUIP":"UNLOCK"}</button>}
  {feedback&&<small role="status">{feedback}</small>}
 </div>
}
export function PermanentSkillLane({unitId,baseId,readOnly=false}:{unitId:string;baseId:string;readOnly?:boolean}){
 const state=useBattleStore(s=>s.progression);
 if(!permanentSkillsEnabled(state))return null;
 const matches=PERMANENT_SKILL_VARIANTS.filter(v=>v.baseId===baseId&&(v.owner===unitId||(v.owner==="mystic-pet"||v.owner==="feral-pet")&&unitId.startsWith("pet:")));
 return <>{matches.map(v=><PermanentSkillControls key={v.id} unitId={unitId} skillId={v.id} readOnly={readOnly} inline/>)}</>
}
