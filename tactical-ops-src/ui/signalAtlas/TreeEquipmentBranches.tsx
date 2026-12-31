import {useEffect,useRef,useState} from "react";
import type {HeroId} from "../../data/playerGrowth";
import {TREE_EQUIPMENT_BRANCHES,treeEquipmentEnabled,treeEquipmentSelection,treeEquipmentUnlocked,type TreeEquipmentChoice} from "../../data/skillTreeEquipment";
import {useBattleStore} from "../../store/battleStore";
import {hasActiveGrowthRun} from "./model";

/** Actual saved alternative kits, in the existing tree. This is not a second
 * progression system. Changing one variant costs zero points and uses the
 * canonical revisioned selector. Ranks/discipline/Mastery are independent. */
export function TreeEquipmentBranches({heroId,readOnly=false}:{heroId:HeroId;readOnly?:boolean}){
 const progression=useBattleStore(s=>s.progression);
 const status=useBattleStore(s=>s.progressionStatus);
 const pending=useBattleStore(s=>s.progressionCommitPending||s.busy||s.kodaSavePending||s.shadowSavePending||s.fieldRendSavePending);
 const localRun=useBattleStore(s=>!!s.squadDefense||!!s.siegePractice||!!s.lastHowl||!!s.replayRun||s.screen!=="war-table");
 const error=useBattleStore(s=>s.progressionError);
 const equip=useBattleStore(s=>s.selectTreeEquipment);
 const [busy,setBusy]=useState(false),[feedback,setFeedback]=useState("");
 const mutation=useRef(false),generation=useRef(0);
 useEffect(()=>{generation.current++;setFeedback("");return()=>{generation.current++;};},[heroId]);
 const branch=TREE_EQUIPMENT_BRANCHES[heroId];
 const selected=treeEquipmentSelection(progression,heroId);
 const selectedTitle=branch.options.find(row=>row.id===selected)?.title;
 const unlocked=treeEquipmentUnlocked(progression,heroId);
 const verified=progression?.personalSquadDefenseV1===true;
 const blocked=readOnly||pending||busy||localRun||hasActiveGrowthRun(progression)||progression?.lastHowl?.status==="ACTIVE"||status!=="ready"||!!error;
 const available=unlocked&&verified&&!blocked;
 const unlockReason=heroId==="alpha"&&progression?.fieldOps?.fieldContracts?.sidegrade==="reach-rend"?"Refresh Field Contracts rotation.":branch.unlock;
 const lockReason=!unlocked?unlockReason:!verified?"Manage this variant in mission preparation; confirmed account loadout required here.":readOnly?"Read-only during mission preparation.":blocked?"Finish the operation or refresh before changing skills.":"0 points to switch · applies to future eligible operations and personal Squad Defense.";
 async function select(choice:TreeEquipmentChoice){
  if(!available||mutation.current||choice===selected)return;
  mutation.current=true;setBusy(true);setFeedback("");
  const gen=generation.current;
  try{
   const ok=await equip(heroId,choice);
   if(gen===generation.current)setFeedback(ok?"Equipped · confirmed by your account.":"Change not confirmed. Refresh before retrying.");
  }finally{mutation.current=false;setBusy(false);}
 }
 const title=branch.options.map(row=>row.title).join(" / ");
 if(!treeEquipmentEnabled())return null;
 return <details key={heroId} data-tree-equipment={heroId} style={{flexShrink:0,margin:0,padding:"0 8px",background:"#0c1b25",borderBottom:"1px solid #34515e",color:"#dce8eb"}} aria-label={branch.label}>
  <summary style={{minHeight:44,padding:"6px 2px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,cursor:"pointer",fontSize:11,lineHeight:1.25,flexWrap:"wrap"}}>
   <span style={{minWidth:0}}><strong style={{color:"#e8ce93",display:"block"}}>{title}</strong><span style={{color:"#b5cbd5"}}>{selectedTitle?selectedTitle+" recorded":unlocked?"Base kit · choose variant":unlockReason}</span></span>
   <span style={{fontSize:10,color:available?"#9fe0d8":"#b7c8d0"}}>{available?"0 PT · EXPAND ▾":"▾ VIEW"}</span>
  </summary>
  <div style={{maxHeight:"32vh",overflowY:"auto",padding:"0 2px 6px",overscrollBehavior:"contain"}}>
   <p style={{fontSize:11,lineHeight:1.3,color:"#b6c9d3",margin:"2px 0 5px"}}>{lockReason}</p>
   <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:5}}>
    {branch.options.map(row=><button type="button" key={row.id} data-tree-equipment-choice={row.id} aria-pressed={selected===row.id}
        disabled={!available||selected===row.id} onClick={()=>void select(row.id)} style={{padding:"6px",minWidth:0,minHeight:44,display:"grid",alignContent:"start",textAlign:"left",gap:4,fontSize:11,lineHeight:1.3,border:"1px solid "+(selected===row.id?"#edcb8d":"#3b5764"),borderRadius:5,background:selected===row.id?"#26373b":"#0c1721",color:"#dce8eb",overflowWrap:"anywhere"}}>
       <strong>{row.title}</strong><span>{row.copy}</span><span style={{color:selected===row.id?"#edcb8d":available?"#a0e2d9":"#9aacb5",fontSize:10}}>{selected===row.id?"✓ RECORDED":available?"EQUIP · 0 PT":"LOCKED"}</span>
      </button>)}
   </div>
   <p style={{fontSize:10,lineHeight:1.3,margin:"5px 0 0",color:"#aebfc8"}}>Base skill values; your ranks, doctrine and Mastery may modify the equipped effects and are preserved.{heroId==="ally-02"?" Heavy / Wide still adapts Lunge separately.":""}</p>
   {feedback&&<p role="status" style={{fontSize:11,color:"#d8cd9d",margin:"4px 0"}}>{feedback}</p>}
  </div>
 </details>
}
