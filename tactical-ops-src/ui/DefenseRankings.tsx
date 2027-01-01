import {useEffect,useRef,useState} from "react";
import {Trophy} from "lucide-react";
import {loadDefenseLeaderboard,RANK_ORIGINS,type RankPeriod,type DefenseLeaderboard} from "../host/defenseRankings";
import {defenseAuthorityScope,sameAuthorityScope} from "../host/squadDefenseAuthority";
import type {CheckpointOrigin} from "../data/defenseChallenge";
import {chapterName} from "./DefenseChapterMap";
export function DefenseRankings(){
  const [open,setOpen]=useState(false),[origin,setOrigin]=useState<CheckpointOrigin>(0),[period,setPeriod]=useState<RankPeriod>("all_time"),[retry,setRetry]=useState(0);
  const [saved,setSaved]=useState<{scope:readonly unknown[];data:DefenseLeaderboard;origin:CheckpointOrigin;period:RankPeriod}|null>(null);
  const [error,setError]=useState(false);
  const panel=useRef<HTMLElement>(null);
  const toggle=()=>{setOpen(v=>!v);if(!open)requestAnimationFrame(()=>panel.current?.scrollIntoView({block:"start",behavior:"auto"}));};
  useEffect(()=>{
    if(!open)return;
    let alive=true;const scope=defenseAuthorityScope();setError(false);setSaved(null);
    if(!scope){setError(true);return;}
    void loadDefenseLeaderboard(origin,period).then(data=>{if(alive&&sameAuthorityScope(scope))setSaved({scope,data,origin,period})}).catch(()=>{if(alive&&sameAuthorityScope(scope))setError(true)});
    return()=>{alive=false};
  },[open,origin,period,retry]);
  const board=saved&&saved.origin===origin&&saved.period===period&&sameAuthorityScope(saved.scope)?saved.data:null;
  return <section ref={panel} className="t-rns-defense-actions" aria-label="Squad Defense rankings">
    <button type="button" className="t-btn" aria-expanded={open} onClick={toggle} style={{minHeight:44,display:"flex",alignItems:"center",gap:8}}><Trophy aria-hidden="true" size={18}/> Personal squad rankings</button>
    {open?<div style={{display:"grid",gap:8,minWidth:0}}>
      <span className="t-rns-kicker">Confirmed clears · Rules V1</span>
      <div style={{display:"grid",gridTemplateColumns:"minmax(0,1fr) minmax(0,1fr)",gap:6}}>
        <label>Start point<select aria-label="Ranking start point" value={origin} onChange={e=>setOrigin(Number(e.target.value) as CheckpointOrigin)} style={{width:"100%",minWidth:0,minHeight:44,border:"1px solid #53646d",background:"#14232d",color:"#e8edf0",colorScheme:"dark",borderRadius:4,paddingLeft:6}}>{RANK_ORIGINS.map(o=><option key={o} value={o}>{o===0?"Full run":chapterName(o)+" "+(o+1)}</option>)}</select></label>
        <label>Period<select aria-label="Ranking period" value={period} onChange={e=>setPeriod(e.target.value as RankPeriod)} style={{width:"100%",minWidth:0,minHeight:44,border:"1px solid #53646d",background:"#14232d",color:"#e8edf0",colorScheme:"dark",borderRadius:4,paddingLeft:6}}><option value="all_time">All time</option><option value="weekly">This week</option></select></label>
      </div>
      {error||board?.status==="HOLD"?<><p role="status">Confirmed standings unavailable. Your saved campaign is unaffected.</p><button type="button" className="t-btn" style={{minHeight:44}} onClick={()=>setRetry(x=>x+1)}>Refresh rankings</button></>:!board?<p role="status">Loading confirmed standings…</p>:<>
        {board.personalBest?<p><strong>Personal best · #{board.self!.rank}</strong><br/>Stage {board.personalBest.stage} · {board.personalBest.score.toLocaleString("en-US")} points</p>:<p>No confirmed personal record for this start point.</p>}
        {board.period==="weekly"?<small>UTC week from {board.week}</small>:null}
        {board.rows.length?<ol aria-label="Confirmed ranking positions" style={{listStyle:"none",padding:0,margin:0,display:"grid",gap:6}}>{board.rows.map(r=><li key={r.alias} style={{display:"grid",gridTemplateColumns:"auto minmax(0,1fr)",gap:8,alignItems:"center",padding:"5px 0",borderBottom:"1px solid rgba(168,201,207,.18)"}}><strong style={{color:"#cdbb83"}}>#{r.rank}</strong><div style={{minWidth:0,overflowWrap:"anywhere"}}><strong>{board.self?.alias===r.alias?"You":r.alias}</strong><small style={{display:"block"}}>Stage {r.stage} · {r.score.toLocaleString("en-US")} pts</small></div></li>)}</ol>:<p>No confirmed results yet.</p>}
        <button className="t-btn" type="button" style={{minHeight:44}} onClick={()=>setRetry(x=>x+1)}>Refresh rankings</button>
      </>}
    </div>:null}
  </section>;
}
