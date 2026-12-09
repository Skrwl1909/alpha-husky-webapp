import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Swords } from "lucide-react";
import { cellKey, fieldPercentForGrid } from "../combat/movement";
import { missionBattlefield, getMissionDef } from "../data/operations";
import { getSkill } from "../data/skills";
import type { CombatUnit } from "../combat/types";
import { Token } from "./Battle";
import { cellTouchStyle } from "./battlePresentation";
import { tacticalActionImageForCommand, tacticalActionImageForSkill } from "./tacticalActionIcons";
import { commandArenaMatch, loadArenaReplay, loadArenaState, previewArenaMatch, setArenaPublished, startArenaMatch,
  type ArenaLegal, type ArenaMatch, type ArenaReplay, type ArenaRosterUnit, type ArenaState, type ArenaView } from "../host/tacticalArena";
import { CACHE_KEY } from "../version";
import { FoundationProgressionError } from "../host/foundationProgression";

const labelUnit=(u:CombatUnit)=>`${u.name} · ${u.team==="ally"?"Your squad":"Opponent"}`;
const group=(c:ArenaLegal)=>c.type==="skill"?c.skillId:c.type;
function knownSkillName(id:string){try{const skill=getSkill(id);return skill?.name??id;}catch{return id;}}
function errorCopy(error:unknown){
  const e=error instanceof FoundationProgressionError?error.code:"";
  if(e==="arena_disabled"||e==="http_404")return "Tactical Arena is currently closed.";
  if(e==="arena_unavailable"||e==="http_503")return "Arena is temporarily unavailable. Try again.";
  if(e==="arena_companion_unsupported")return "This companion is not supported in Tactical Arena yet. Pick Shadow or another eligible companion.";
  if(e==="invalid_tactical_arena_response")return "The game could not read the server’s lineup. Reopen the Mini App and retry.";
  if(e==="tactical_settlement_pending")return "Your last operation is still settling. Return to War Table and try again.";
  if(e==="arena_ineligible"||e==="invalid_squad")return "This squad is not eligible. Review your roster.";
  if(e==="opponent_unavailable")return "That snapshot is no longer available. Refresh opponents.";
  if(e==="stale_revision")return "The server had a newer turn. Your last confirmed position was restored.";
  if(e==="invalid_command")return "That action is no longer legal. Choose a highlighted option.";
  if(e==="unauthorized"||e==="http_401")return "Sign in again to reach Tactical Arena.";
  return "Could not reach Tactical Arena. Your last confirmed turn is safe.";
}
// Arena uses the common Tactical renderer; its private styling is paid for only by eligible clients.
let arenaStyle:Promise<void>|undefined;
function loadArenaStyle(){
  return arenaStyle??=new Promise<void>((resolve,reject)=>{
    const link=document.createElement("link");
    link.rel="stylesheet";
    link.href="/css/tactical_arena_v1.css?v="+CACHE_KEY;
    link.integrity="sha256-uqnfE/xD45gMzmtvv+gyB+6IicwoyVEKFnXPZuva4i8=";
    link.onload=()=>resolve();
    link.onerror=()=>{link.remove();arenaStyle=undefined;reject(new Error("Arena stylesheet unavailable"));};
    document.head.append(link);
  });
}
export function TacticalArenaEntry({capable,command,onOpen}:{capable:boolean;command:boolean;onOpen:(s:ArenaState)=>void}){
  const [state,setState]=useState<ArenaState|null>(null);
  const [attempt,retry]=useState(0);
  const [error,setError]=useState("");
  useEffect(()=>{
    if(!capable){setState(null);return;}
    let current=true;
    setError("");
    loadArenaState().then(async s=>{
      if(current&&(s.enabled||(s.match&&!s.match.result)))await loadArenaStyle();
      if(current)setState(s);
    }).catch(e=>{if(current){setError(errorCopy(e));setState(null);}});
    return ()=>{current=false;};
  },[capable,attempt]);
  if(!capable)return null;
  const resumable=Boolean(state?.match&&!state.match.result);
  if(command&&!resumable)return null;
  if(!state?.enabled&&!resumable&&!error)return null;
  return <section className="t-panel t-arena-entry" aria-label="Tactical Arena">
    <span className="t-kicker">EARLY ACCESS · RELAY CONTROL</span><h2><Swords className="t-ico" aria-hidden/> Tactical Arena</h2>
    <p>{resumable?"Pick up your duel from its last confirmed turn.":"Put your current squad up against a frozen build played by AI."}</p>
    {error?<><p role="alert">{error}</p><button className="t-btn" onClick={()=>retry(n=>n+1)}>Retry Tactical Arena</button></>:state?<button className="t-btn t-btn-primary" onClick={()=>onOpen(state)}>{resumable?"Resume Tactical Arena":"Open Tactical Arena"}</button>:null}
  </section>;
}

function Board({view,choices,busy,chosen,onCommand}:{view:ArenaView;choices:ArenaLegal[];busy:boolean;chosen:string|null;onCommand:(c:ArenaLegal)=>void}){
  const {battle,cols,rows,zone}=view;
  const intents=new Map(choices.flatMap(c=>c.type==="move"?[[cellKey(c.c,c.r),c] as const]:[]));
  const targets=new Map(choices.flatMap(c=>c.type==="skill"&&c.targetId?[[c.targetId,c] as const]:[]));
  const place=(c:number,r:number)=>{const p=fieldPercentForGrid(c,r,cols,rows);return {left:`${p.x}%`,top:`${p.y}%`};};
  const active = battle.units.find(u=>u.id===battle.activeId);
  const living=battle.units.filter(u=>!u.defeated&&u.hp>0);
  const presence=new Set(living.filter(u=>zone.some(c=>c.c===u.c&&c.r===u.r)).map(u=>u.team));
  const relay=presence.size===2?"Contested":presence.has("ally")?"Your squad inside":presence.has("enemy")?"Opponent inside":"Unoccupied";
  return <div className="t-arena-field-wrap"><div className="t-field" aria-label="Duel battlefield">
    <img className="t-field-art" src={missionBattlefield(getMissionDef("field-relay-recovery")).art} alt=""/><div className="t-field-grade"/>
    <div className="t-grid" aria-hidden>{Array.from({length:cols*rows},(_,i)=><i key={i} style={place(i%cols,Math.floor(i/cols))}/>)}</div>
    {zone.map(({c,r})=><div key={cellKey(c,r)} className="t-hold-cell is-hold-area t-arena-relay-tile" aria-label="Relay control tile" style={place(c,r)}/>)}
    {[...intents.values()].map(c=><button type="button" disabled={busy} key={cellKey(c.c,c.r)} className="t-hit t-cell-hit t-arena-move-target" style={{...place(c.c,c.r),...cellTouchStyle(c.r,cols,rows)} as CSSProperties} aria-label={`Move to column ${c.c+1}, row ${c.r+1}`} onClick={()=>onCommand(c)}><span aria-hidden>◆</span></button>)}
    {battle.units.map(u=><Token key={u.id} unit={u} selected={active?.id===u.id&&!view.result} validTarget={targets.has(u.id)}
      targeting={Boolean(chosen&&chosen!=="move"&&targets.size)} attacking={false} inspecting={false} signalCarrier={false}
      idleTarget={battle.units.filter(e=>e.team!==u.team&&!e.defeated).sort((a,b)=>Math.hypot(a.c-u.c,a.r-u.r)-Math.hypot(b.c-u.c,b.r-u.r))[0]}
      arena={{cols,rows,busy,onTap:targets.has(u.id)?()=>onCommand(targets.get(u.id)!):undefined}}/>)}
    {living.map(u=><i key={"marker:"+u.id} className="t-arena-marker" data-side={u.team} data-active={u.id===active?.id&&!view.result} style={place(u.c,u.r)} aria-hidden="true"/>)}
  </div><span className="t-arena-zone-label">Relay zone · {relay}</span></div>;
}
function Composition({name,units}:{name:string;units:ArenaRosterUnit[]}){
  return <section className="t-arena-roster"><h3>{name}</h3>{units.length?<ul>{units.map((u,i)=><li key={i}><strong>{u.name}{u.discipline?` · ${u.discipline}`:""}</strong>
    <span>{u.hp} HP · {u.atk} ATK · {u.spd} SPD · {u.move} MOVE</span>
    <small>{u.skills.map(s=>knownSkillName(s.name)).join(" / ")}</small></li>)}</ul>:<p>Select a complete squad to preview its actual abilities.</p>}</section>;
}
function battleEvent(view:ArenaView,index:number){
  const row=view.log[index];
  const actor=view.battle.units.find(u=>u.id===row.actorId);
  const who=actor?labelUnit(actor):"Relay";
  const effects=row.events.flatMap(e=>{
    if(!["damage","heal","status","defeat","ticker"].includes(e.type))return [];
    const target=view.battle.units.find(u=>u.id===e.unitId);
    const detail=e.type==="damage"?`${e.amount??0} damage`:e.type==="heal"?`${e.amount??0} healing`:e.text||e.type;
    return [target?`${detail} · ${target.name}`:detail];
  });
  const action=row.skillId?knownSkillName(row.skillId):row.command==="skip"?"Held":row.command==="score"?"Scored":row.command==="move"?"Moved":"Activated";
  return `R${row.round} · ${who} · ${action}${effects.length?" · "+[...new Set(effects)].join(" / "):""}`;
}
export function TacticalArena({initial,onExit}:{initial:ArenaState;onExit:()=>void}){
  const [state,setState]=useState(initial);
  const [opponentId,setOpponent]=useState(initial.opponents[0]?.id??"");
  const [squad,setSquad]=useState(initial.challenger.squadIds);
  const [previewState,setPreview]=useState<{
    key:string; value?:{ally:ArenaRosterUnit[];enemy:ArenaRosterUnit[]}; error?:string; code?:string
  }|null>(null);
  const [previewRetry,setPreviewRetry]=useState(0);
  const [showMatch,setShowMatch]=useState(Boolean(initial.match));
  const [chosen,setChosen]=useState<string|null>(null);
  const [selected,setSelected]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [confirmPublish,setConfirmPublish]=useState(false);
  const [replay,setReplay]=useState<ArenaReplay|null>(null);
  const [replayIndex,setReplayIndex]=useState(0);
  const opLock=useRef(false);
  const alive=useRef(true);
  const match=state.match;
  const enemy=state.opponents.find(o=>o.id===opponentId);
  const ready=!!enemy&&squad[0]==="alpha"&&squad.length===3&&new Set(squad).size===3;
  const previewKey=JSON.stringify([opponentId,squad,previewRetry]);
  const currentPreview=state.enabled&&ready&&previewState?.key===previewKey?previewState:null;
  const preview=currentPreview?.value;
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{
    if(showMatch||!ready||!state.enabled){setPreview(null);return;}
    let current=true;
    setPreview(null);
    previewArenaMatch(opponentId,squad).then(
      value=>{if(current)setPreview({key:previewKey,value});},
      error=>{
        if(!current)return;
        const raw=error instanceof FoundationProgressionError?error.code:"";
        const code=/^(arena_(disabled|unavailable|companion_unsupported|ineligible)|invalid_(squad|request|tactical_arena_response)|tactical_settlement_pending|unauthorized|opponent_unavailable|http_[45][0-9]{2})$/.test(raw)?raw:"preview_unavailable";
        setPreview({key:previewKey,error:errorCopy(error),code});
      });
    return ()=>{current=false;};
  },[showMatch,ready,opponentId,squad,state.enabled,previewKey]);
  useEffect(()=>{
    const back=(e:KeyboardEvent)=>{
      if(e.key!=="Escape"||e.defaultPrevented||opLock.current)return;
      e.preventDefault();
      if(replay){setReplay(null);return;}
      if(chosen){setChosen(null);return;}
      onExit();
    };
    window.addEventListener("keydown",back);
    return ()=>window.removeEventListener("keydown",back);
  },[onExit,replay,chosen]);
  const legal=useMemo(()=>match?.legal??[],[match]);
  const menu=useMemo(()=>Array.from(new Map(legal.map(c=>[group(c),c] as const)).values()),[legal]);
  const choices=legal.filter(c=>group(c)===chosen);
  const actionChoice=choices.find(c=>String(legal.indexOf(c))===selected)??choices[0];
  const transact=async(action:()=>Promise<void>,resync=false)=>{
    if(opLock.current)return;
    opLock.current=true;setBusy(true);setError("");
    try{await action();}
    catch(e){
      if(alive.current)setError(errorCopy(e));
      if(resync)try{const s=await loadArenaState();if(alive.current)setState(s);}catch{/* preserve last confirmed view */}
    }finally{opLock.current=false;if(alive.current)setBusy(false);}
  };
  const submit=(command:ArenaLegal)=>{
    if(!match||match.result||busy||replay)return;
    setChosen(null);setSelected("");
    void transact(async()=>{const next=await commandArenaMatch(match,command);if(alive.current)setState(s=>({...s,match:next}));},true);
  };
  const terminal=showMatch&&match?.result;
  const view=replay?replay.frames[replayIndex]:showMatch?match:null;
  const unit=view?.battle.units.find(u=>u.id===view.battle.activeId);
  const targetLabel=(a:ArenaLegal)=>a.type==="move"?`Column ${a.c+1}, row ${a.r+1}`:a.type==="skip"?"End turn":
    a.targetId?view?.battle.units.find(u=>u.id===a.targetId)?.name??"Target":"Self / area";
  const startsPaused=!state.enabled;
  const score=view?`${view.score.ally} – ${view.score.enemy}`:"";
  const lastEvent=view?view.log.reduce((last,row,i)=>row.command==="score"||row.events.some(e=>["damage","heal","defeat"].includes(e.type))?i:last,-1):-1;
  return <div className="t-fill t-arena-root" data-tactical-escape-owner>
    <div className="t-brief t-war-table-premium t-arena-screen">
      <header className="t-panel t-arena-header"><div><span className="t-kicker">WAR TABLE · ASYNC DUEL</span><h1 className="t-title">TACTICAL ARENA</h1></div>
        <button type="button" className="t-btn" disabled={busy} onClick={onExit}>War Table</button></header>
      <p className="t-arena-fine">Duel against an AI-controlled frozen squad. No rank, rewards or stakes.</p>
      {error?<p role="alert" className="t-wt-error">{error}</p>:null}
      {!view?<section className="t-panel t-arena-brief" aria-label="Prepare Tactical Arena squad">
        <h2>Prepare your squad</h2>
        {startsPaused?<p>New duels are paused. Accepted duels can still be resumed.</p>:<>
          <p>Select three available fighters. Stats and companion abilities come from your current server-confirmed build.</p>
          <div className="t-arena-picks">
            {state.challenger.options.map(o=>{
              const checked=squad.includes(o.id);
              return <label key={o.id}><input type="checkbox" checked={checked} disabled={busy||o.id==="alpha"||!checked&&squad.length>=3}
                onChange={()=>{setConfirmPublish(false);setSquad(s=>checked?s.filter(x=>x!==o.id):[...s,o.id]);}}/>{o.name}</label>;
            })}
          </div>
          <label className="t-arena-opponent">Opponent snapshot
            <select value={opponentId} disabled={busy} onChange={e=>setOpponent(e.currentTarget.value)}>
              {!state.opponents.length?<option value="">No challenge available</option>:null}
              {state.opponents.map(o=><option key={o.id} value={o.id}>{o.name}{o.training?" (training template)":""}</option>)}
            </select>
          </label>
          {!preview&&enemy?.composition.length?<p>Frozen roles: {enemy.composition.join(" · ")}</p>:null}
          <div className="t-arena-compositions"><Composition name="Your build" units={preview?.ally??[]}/><Composition name={enemy?.name??"Opponent"} units={preview?.enemy??[]}/></div>
          {currentPreview?.error?<>
            <p role="alert">{currentPreview.error} <small>({currentPreview.code})</small></p>
            <button className="t-btn" disabled={busy} onClick={()=>setPreviewRetry(n=>n+1)}>Retry build preview</button>
          </>:ready&&!preview?<p role="status">Checking squad…</p>:null}
          <p>Hold more marked relay tiles than the opponent at the end of a round to score. First to three wins; otherwise the round-limit lead wins. Eliminations alone do not win.</p>
          <div className="t-arena-row">
            <button type="button" className="t-btn t-btn-primary" disabled={busy||!ready||!preview||!!match&&!match.result} onClick={()=>void transact(async()=>{
              const next=await startArenaMatch(opponentId,squad);
              if(alive.current){setState(s=>({...s,match:next}));setShowMatch(true);}
            },true)}>Deploy</button>
            <button type="button" className="t-btn" disabled={busy} onClick={()=>void transact(async()=>{const s=await loadArenaState();if(alive.current){setState(s);if(!s.opponents.some(o=>o.id===opponentId))setOpponent(s.opponents[0]?.id??"");}})}>Refresh opponents</button>
          </div>
          <details className="t-arena-snapshot"><summary>Your challenge snapshot</summary>
            <p>{state.published?"Your frozen squad is available as an AI opponent.":"Your squad is private unless you publish a frozen snapshot."} Publishing changes no equipment or progression.</p>
            {state.published?<button className="t-btn" disabled={busy} onClick={()=>void transact(async()=>{const s=await setArenaPublished(false,[]);if(alive.current)setState(s);})}>Remove snapshot</button>:
              confirmPublish?<div className="t-arena-row"><button className="t-btn t-btn-primary" disabled={busy||!preview} onClick={()=>void transact(async()=>{const s=await setArenaPublished(true,squad);if(alive.current){setState(s);setConfirmPublish(false);}})}>Confirm publication</button><button className="t-btn" disabled={busy} onClick={()=>setConfirmPublish(false)}>Cancel</button></div>:
              <button className="t-btn" disabled={busy||!preview} onClick={()=>setConfirmPublish(true)}>Publish snapshot…</button>}
          </details>
        </>}
        {match&&!match.result?<button className="t-btn t-btn-primary" disabled={busy} onClick={()=>setShowMatch(true)}>Resume confirmed duel</button>:null}
      </section>:<>
      <section className="t-panel t-arena-battle" aria-label={replay?"Recorded duel replay":"Tactical Arena battlefield"}>
        <div className="t-arena-row t-arena-status"><div><strong>{replay?"Recorded replay":terminal?"Duel finished":`ROUND ${view.battle.round}`}</strong>
          <span>{replay||terminal?null:unit?` · ${unit.name} to act`:""}</span></div><b aria-label="Relay score">Relay {score}</b></div>
        <Board view={view} choices={replay?[]:choices} busy={busy} chosen={chosen} onCommand={submit}/>
        <div className="t-arena-hp-rack" aria-label="Squad health">
          {(["ally","enemy"] as const).map(team=><section key={team} data-side={team} aria-label={team==="ally"?"Your squad health":"Opponent squad health"}>
            <strong>{team==="ally"?"YOUR SQUAD":"OPPONENT"}</strong><ul>
            {view.battle.units.filter(u=>u.team===team).map(u=><li key={u.id}><span>{u.name}</span>
              <b aria-label={`${u.hp} of ${u.maxHp} HP`}>{u.hp}/{u.maxHp}</b></li>)}
            </ul></section>)}
        </div>
        {replay?<><div className="t-arena-row">
          <button className="t-btn" disabled={replayIndex===0} onClick={()=>setReplayIndex(i=>i-1)}>Previous</button>
          <span role="status">{replayIndex+1} / {replay.frames.length}</span>
          <button className="t-btn" disabled={replayIndex+1===replay.frames.length} onClick={()=>setReplayIndex(i=>i+1)}>Next</button>
          <button className="t-btn" onClick={()=>setReplay(null)}>Close replay</button>
        </div><p role="status">{view.log.length?battleEvent(view,view.log.length-1):"Recorded starting formation"}</p></>:!terminal?<div className="t-arena-orders">
          <div className="t-arena-row" aria-label="Legal orders">
          {menu.map(c=>{
            const icon=c.type==="skill"?tacticalActionImageForSkill(c.skillId):tacticalActionImageForCommand(c.type==="move"?"move":"skip");
            return <button type="button" className={`t-btn${chosen===group(c)?" t-btn-primary":""}`} key={group(c)} disabled={busy} aria-pressed={chosen===group(c)}
              onClick={()=>{setSelected("");if(c.type==="skip")submit(c);else setChosen(chosen===group(c)?null:group(c));}}>{icon?<img src={icon} alt="" aria-hidden/>:null}{c.name}</button>;
          })}
          </div>
          {chosen&&actionChoice?<div className="t-arena-row"><label>Legal target
            <select aria-label="Legal target" value={String(legal.indexOf(actionChoice))} disabled={busy} onChange={e=>setSelected(e.currentTarget.value)}>
              {choices.map(c=><option key={legal.indexOf(c)} value={legal.indexOf(c)}>{targetLabel(c)}</option>)}
            </select></label><button className="t-btn t-btn-primary" disabled={busy} onClick={()=>submit(actionChoice)}>Confirm action</button></div>:null}
          <p role="status">{busy?"Confirming turn…":lastEvent>=0?battleEvent(view,lastEvent):"Choose a legal action or end your turn."}</p>
        </div>:null}
      </section>
      {terminal&&!replay?<section className="t-panel t-arena-result" aria-label="Duel result">
        <h2>{terminal.outcome==="victory"?"Victory":terminal.outcome==="defeat"?"Defeat":"Draw"}</h2>
        <p>Confirmed by Tactical Arena · Round {terminal.round} · Relay {score} · No rewards</p>
        <ol>{view.log.map((_,i)=>i).slice(-8).map(i=><li key={i}>{battleEvent(view,i)}</li>)}</ol>
        <div className="t-arena-row"><button className="t-btn" disabled={busy} onClick={()=>void transact(async()=>{if(!match)return;const r=await loadArenaReplay(match);if(alive.current){setReplay(r);setReplayIndex(0);}})}>Replay duel</button>
          {state.enabled?<button className="t-btn t-btn-primary" disabled={busy} onClick={()=>{setShowMatch(false);setError("");}}>Choose another opponent</button>:null}</div>
      </section>:null}
      </>}
    </div>
  </div>;
}
