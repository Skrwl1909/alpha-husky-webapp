import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, Crosshair, Flag, PawPrint, Plus, Swords } from "lucide-react";
import { cellKey, fieldPercentForGrid } from "../combat/movement";
import { missionBattlefield, getMissionDef } from "../data/operations";
import { getSkill } from "../data/skills";
import type { CombatUnit } from "../combat/types";
import { Token } from "./Battle";
import { useBattleSkinArt } from "./combatPresentation/SkinnedActor";
import { cellTouchStyle } from "./battlePresentation";
import { tacticalActionImageForCommand, tacticalActionImageForSkill } from "./tacticalActionIcons";
import { arenaRosterArt, commandArenaMatch, loadArenaReplay, loadArenaState, previewArenaMatch, saveArenaBuild, setArenaPublished, startArenaMatch,
  type ArenaLegal, type ArenaMatch, type ArenaOpponent, type ArenaReplay, type ArenaRosterUnit, type ArenaState, type ArenaView, type ArenaLeaderboard, type ArenaPreview } from "../host/tacticalArena";
import { CACHE_KEY } from "../version";
import { FoundationProgressionError } from "../host/foundationProgression";

const baseAlphaArt="/images/tactical_ops/alpha.png";
const defaultArenaAppearance={equippedBattleSkinKey:"default"} as const;
const rosterPortrait=(id:string)=>arenaRosterArt[id==="alpha"?"alpha":id==="ally-02"?"skirmisher":id==="ally-03"?"support":""];
const arenaName=(name:string)=>name==="ALPHA"?"Howler":name;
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
  if(e==="ranking_status_changed")return "Ranked availability changed. Review the duel type before deploying again.";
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
    link.integrity="sha256-/AfYhlW9ZZCNMYAmCGUyeUOWGeYKO7S2CUY1BlHMBZA=";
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

function Board({view,choices,busy,chosen,onCommand,tape}:{view:ArenaView;choices:ArenaLegal[];busy:boolean;chosen:string|null;onCommand:(c:ArenaLegal)=>void;tape:string}){
  const last=useRef({tape,length:view.log.length});
  const [cue,setCue]=useState<{view:ArenaView;rows:ArenaView["log"]}>();
  useEffect(()=>{
    const prior=last.current;
    last.current={tape,length:view.log.length};
    setCue(undefined);
    if(prior.tape!==tape||prior.length>=view.log.length)return;
    const rows=view.log.slice(prior.length);
    setCue({view,rows});
    const timer=window.setTimeout(()=>setCue(undefined),460);
    return ()=>window.clearTimeout(timer);
  },[view,tape]);
  const cues=cue?.view===view?cue.rows:[];
  const resolved=cues.flatMap(row=>row.events.map(event=>({event,row})));
  const actorIds=new Set(cues.filter(row=>row.skillId).map(row=>row.actorId));
  const {battle,cols,rows,zone}=view;
  const atlas=useBattleSkinArt(defaultArenaAppearance);
  const intents=new Map(choices.flatMap(c=>c.type==="move"?[[cellKey(c.c,c.r),c] as const]:[]));
  const targets=new Map(choices.flatMap(c=>c.type==="skill"&&c.targetId?[[c.targetId,c] as const]:[]));
  const place=(c:number,r:number)=>{const p=fieldPercentForGrid(c,r,cols,rows);return {left:`${p.x}%`,top:`${p.y}%`};};
  const active = battle.units.find(u=>u.id===battle.activeId);
  const living=battle.units.filter(u=>!u.defeated&&u.hp>0);
  const presence=new Set(living.filter(u=>zone.some(c=>c.c===u.c&&c.r===u.r)).map(u=>u.team));
  const relaySide=presence.size===2?"contested":presence.has("ally")?"ally":presence.has("enemy")?"enemy":"neutral";
  const relay=relaySide==="contested"?"Contested":relaySide==="ally"?"Your squad inside":relaySide==="enemy"?"Opponent inside":"Unoccupied";
  return <div className="t-arena-field-wrap" data-relay={relaySide}><div className="t-field" aria-label="Duel battlefield">
    <img className="t-field-art" src={missionBattlefield(getMissionDef("field-relay-recovery")).art} alt=""/><div className="t-field-grade"/>
    <div className="t-grid" aria-hidden>{Array.from({length:cols*rows},(_,i)=><i key={i} style={place(i%cols,Math.floor(i/cols))}/>)}</div>
    {zone.map(({c,r})=><div key={cellKey(c,r)} className="t-hold-cell is-hold-area t-arena-relay-tile" aria-label="Relay control tile" style={place(c,r)}/>)}
    {[...intents.values()].map(c=><button type="button" disabled={busy} key={cellKey(c.c,c.r)} className="t-hit t-cell-hit t-arena-move-target" style={{...place(c.c,c.r),...cellTouchStyle(c.r,cols,rows)} as CSSProperties} aria-label={`Move to column ${c.c+1}, row ${c.r+1}`} onClick={()=>onCommand(c)}><span aria-hidden>◆</span></button>)}
    {battle.units.map(u=>{
      const impact=resolved.find(({event})=>event.unitId===u.id&&(event.type==="damage"||event.type==="defeat"));
      const attacker=impact&&battle.units.find(other=>other.id===impact.row.actorId);
      const direction=battle.units.find(other=>other.id===resolved.find(({event,row})=>row.actorId===u.id&&event.type==="damage")?.event.unitId);
      const contact=cues.find(row=>row.actorId===u.id&&["alpha-strike","alpha-rend","alpha-reach-rend"].includes(row.skillId??""))?.skillId;
      return <Token key={u.id} unit={u} selected={active?.id===u.id&&!view.result} validTarget={targets.has(u.id)}
      targeting={Boolean(chosen&&chosen!=="move"&&targets.size)} attacking={actorIds.has(u.id)} hitReacting={Boolean(impact)} hitFrom={attacker} facingTarget={direction} battleSkin={u.role==="alpha"&&u.sprite===baseAlphaArt?atlas:null} inspecting={false} signalCarrier={false}
      idleTarget={battle.units.filter(e=>e.team!==u.team&&!e.defeated).sort((a,b)=>Math.hypot(a.c-u.c,a.r-u.r)-Math.hypot(b.c-u.c,b.r-u.r))[0]}
      arena={{cols,rows,busy,contactPose:contact==="alpha-strike"?"strike":contact?"rend":undefined,onTap:targets.has(u.id)?()=>onCommand(targets.get(u.id)!):undefined}}/>;
    })}
    {resolved.filter(({event})=>["damage","heal","defeat"].includes(event.type)).slice(-6).map(({event},i)=>{
      const target=battle.units.find(u=>u.id===event.unitId);
      if(!target)return null;
      const amount=typeof event.amount==="number"&&Number.isFinite(event.amount)?event.amount:null;
      return <span key={i} className="t-arena-effect" data-kind={event.type} style={place(target.c,target.r)} aria-hidden>
        {event.type==="defeat"?"×":event.type==="heal"?amount===null?"+":`+${amount}`:amount===null?"✦":`−${amount}`}
      </span>;
    })}
    {living.map(u=><i key={"marker:"+u.id} className="t-arena-marker" data-side={u.team} data-active={u.id===active?.id&&!view.result} style={place(u.c,u.r)} aria-hidden="true"/>)}
  </div><span className="t-arena-zone-label">Relay zone · {relay}</span></div>;
}
function Portrait({src}:{src?:string}){
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[src]);
  return src&&!failed?<img src={src} alt="" onError={()=>setFailed(true)} draggable={false} />:<PawPrint aria-hidden/>;
}
function Composition({name,units,side}:{name:string;units:ArenaRosterUnit[];side:"ally"|"enemy"}){
  return <section className="t-arena-roster" data-side={side}><h3>{name}</h3>{units.length?<ul>{units.map((u,i)=><li key={i}>
    <div className="t-arena-preview-id"><span className="t-arena-portrait"><Portrait src={u.portrait??arenaRosterArt[u.role]}/></span><strong>{arenaName(u.name)}</strong></div>
    <span>{u.hp} HP · {u.atk} ATK</span>
    <details><summary aria-label={`Inspect ${arenaName(u.name)} build`}>Build details</summary>
      <small>{u.discipline?u.discipline+" · ":""}{u.def==null?"":`${u.def} DEF · `}{u.spd} SPD · {u.move} MOVE</small>
      <ul className="t-arena-preview-skills">{u.skills.map((s,j)=>{const icon=s.id?tacticalActionImageForSkill(s.id):null;return <li key={j}>{icon?<img src={icon} alt="" />:<Crosshair aria-hidden/>}{knownSkillName(s.name)}</li>;})}</ul>
    </details></li>)}</ul>:<p>{side==="ally"?"Choose three fighters.":"Choose a rival."}</p>}</section>;
}
function battleEvent(view:ArenaView,index:number){
  const row=view.log[index];
  const actor=view.battle.units.find(u=>u.id===row.actorId);
  const who=actor?labelUnit(actor):"Relay";
  const effects=row.events.flatMap(e=>{
    if(!["damage","heal","status","defeat","ticker"].includes(e.type))return [];
    const target=view.battle.units.find(u=>u.id===e.unitId);
    const amount=typeof e.amount==="number"&&Number.isFinite(e.amount)?e.amount:null;
    const detail=e.type==="damage"?amount===null?"Hit":`${amount} damage`:e.type==="heal"?amount===null?"Healed":`${amount} healing`:e.text||e.type;
    return [target?`${detail} · ${target.name}`:detail];
  });
  const action=row.skillId?knownSkillName(row.skillId):row.command==="skip"?"Held":row.command==="score"?"Scored":row.command==="move"?"Moved":"Activated";
  return `R${row.round} · ${who} · ${action}${effects.length?" · "+[...new Set(effects)].join(" / "):""}`;
}
function Ranking({board,busy,onChallenge}:{board:ArenaLeaderboard;busy:boolean;onChallenge:(r:ArenaOpponent)=>void}){
  const row=(entry:ArenaLeaderboard["rows"][number],index:number)=>(
    <li key={index} data-you={entry.you}>
      <b aria-label={`Position ${entry.position}`}>#{entry.position}</b>
      <strong>{entry.you?"You":entry.name}</strong>
      <span>{entry.points} pts</span>
      {entry.challenge?<button className="t-btn" disabled={busy} onClick={()=>onChallenge(entry.challenge!)}
        aria-label={`Challenge ${entry.name}`}>Fight</button>:null}
    </li>);
  return <section aria-label="Tactical Arena ranking" className="t-arena-ranking">
    {board.self?<p className="t-arena-ranking-you">Your position <strong>#{board.self.position} · {board.self.points} pts</strong></p>:
      <p className="t-arena-fine">Complete a ranked duel to place.</p>}
    {board.rows.length?<>
      <ol className="t-arena-podium" aria-label="Top 3">{board.rows.slice(0,3).map(row)}</ol>
      {board.rows.length>3?<ol className="t-arena-rank-list" start={4} aria-label="Other ranked players">{board.rows.slice(3).map(row)}</ol>:null}
    </>:<p>No ranked finishers yet. Find a player squad to earn a place.</p>}
    <p className="t-arena-fine">Challenge an AI-controlled saved squad. Defense does not change your rating.</p>
  </section>;
}
export function TacticalArena({initial,onExit}:{initial:ArenaState;onExit:()=>void}){
  const [state,setState]=useState(initial);
  const [opponentId,setOpponent]=useState(initial.opponents[0]?.id??"");
  const [squad,setSquad]=useState(initial.competition?.build.savedSquadIds??initial.challenger.squadIds);
  const [screen,setScreen]=useState<"battle"|"build"|"history"|"ranking">("battle");
  const [historyRival,setHistoryRival]=useState<ArenaOpponent|null>(null);
  const [notice,setNotice]=useState("");
  const [previewState,setPreview]=useState<{
    key:string; value?:ArenaPreview; error?:string; code?:string
  }|null>(null);
  const [previewRetry,setPreviewRetry]=useState(0);
  const [showMatch,setShowMatch]=useState(Boolean(initial.match));
  const [chosen,setChosen]=useState<string|null>(null);
  const [slot,setSlot]=useState<number|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [confirmPublish,setConfirmPublish]=useState(false);
  const [replay,setReplay]=useState<ArenaReplay|null>(null);
  const [replayId,setReplayId]=useState<string|null>(null);
  const [replayIndex,setReplayIndex]=useState(0);
  const opLock=useRef(false);
  const alive=useRef(true);
  const match=state.match;
  const opponents=historyRival&&!state.opponents.some(o=>o.id===historyRival.id)?[historyRival,...state.opponents]:state.opponents;
  const enemy=opponents.find(o=>o.id===opponentId);
  const squadReady=squad[0]==="alpha"&&squad.length===3&&new Set(squad).size===3&&
    squad.every(id=>state.challenger.options.some(o=>o.id===id));
  const previewOpponent=screen==="build"?"reach":enemy?.id;
  const ready=squadReady&&!!previewOpponent;
  const previewKey=JSON.stringify([previewOpponent,squad,previewRetry,screen]);
  const currentPreview=state.enabled&&ready&&previewState?.key===previewKey?previewState:null;
  const preview=currentPreview?.value;
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useEffect(()=>{
    if(showMatch||replay||(screen==="history"||screen==="ranking")||!ready||!state.enabled||!previewOpponent){setPreview(null);return;}
    let current=true;
    setPreview(null);
    previewArenaMatch(previewOpponent,squad).then(
      value=>{if(current)setPreview({key:previewKey,value});},
      error=>{
        if(!current)return;
        const raw=error instanceof FoundationProgressionError?error.code:"";
        const code=/^(arena_(disabled|unavailable|companion_unsupported|ineligible)|invalid_(squad|request|tactical_arena_response)|tactical_settlement_pending|unauthorized|opponent_unavailable|http_[45][0-9]{2})$/.test(raw)?raw:"preview_unavailable";
        setPreview({key:previewKey,error:errorCopy(error),code});
      });
    return ()=>{current=false;};
  },[showMatch,replay,screen,ready,previewOpponent,squad,state.enabled,previewKey]);
  useEffect(()=>{
    const back=(e:KeyboardEvent)=>{
      if(e.key!=="Escape"||e.defaultPrevented||opLock.current)return;
      e.preventDefault();
      if(replay){setReplay(null);return;}
      if(chosen){setChosen(null);return;}
      if(slot!==null){setSlot(null);return;}
      if(!showMatch&&screen!=="battle"){setScreen("battle");return;}
      onExit();
    };
    window.addEventListener("keydown",back);
    return ()=>window.removeEventListener("keydown",back);
  },[onExit,replay,chosen,slot,screen,showMatch]);
  const legal=useMemo(()=>match?.legal??[],[match]);
  const menu=useMemo(()=>Array.from(new Map(legal.map(c=>[group(c),c] as const)).values()),[legal]);
  const choices=legal.filter(c=>group(c)===chosen);
  const immediate=choices.find(c=>c.type==="skill"&&!c.targetId);
  const transact=async(action:()=>Promise<void>,resync=false)=>{
    if(opLock.current)return;
    opLock.current=true;setBusy(true);setError("");setNotice("");
    try{await action();}
    catch(e){
      if(alive.current)setError(errorCopy(e));
      if(resync)try{const s=await loadArenaState();if(alive.current)setState(s);}catch{/* preserve last confirmed view */}
    }finally{opLock.current=false;if(alive.current)setBusy(false);}
  };
  const submit=(command:ArenaLegal)=>{
    if(!match||match.result||busy||replay)return;
    if(!legal.includes(command))return;
    setChosen(null);
    void transact(async()=>{const next=await commandArenaMatch(match,command);if(alive.current)setState(s=>({...s,match:next}));},true);
  };
  const openTab=(next:typeof screen)=>{
    setSlot(null);setConfirmPublish(false);setError("");setNotice("");setScreen(next);
    if(next==="history"||next==="ranking")void transact(async()=>{const refreshed=await loadArenaState();if(alive.current)setState(refreshed);});
  };
  const challenge=(rival:ArenaOpponent)=>{
    setHistoryRival(rival);setOpponent(rival.id);openTab("battle");
  };
  const openReplay=(id:string,revision:number)=>void transact(async()=>{
    const r=await loadArenaReplay({id,revision});
    if(alive.current){setReplayId(id);setReplay(r);setReplayIndex(0);}
  });
  const terminal=showMatch&&match?.result;
  const view=replay?replay.frames[replayIndex]:showMatch?match:null;
  const unit=view?.battle.units.find(u=>u.id===view.battle.activeId);
  const startsPaused=!state.enabled;
  const score=view?`${view.score.ally} – ${view.score.enemy}`:"";
  const lastEvent=view?view.log.reduce((last,row,i)=>row.command==="score"||row.events.some(e=>["damage","heal","defeat"].includes(e.type))?i:last,-1):-1;
  return <div className="t-fill t-arena-root" data-tactical-escape-owner>
    <div className="t-brief t-war-table-premium t-arena-screen" data-phase={view?"combat":"prepare"}>
      <header className="t-panel t-arena-header"><div><span className="t-kicker">RELAY CONTROL</span><h1 className="t-title">TACTICAL ARENA</h1></div>
        <button type="button" className="t-btn" disabled={busy} onClick={onExit}><ChevronLeft aria-hidden/> War Table</button></header>
      {error?<p role="alert" className="t-wt-error">{error}</p>:null}
      {notice?<p role="status" className="t-arena-fine">{notice}</p>:null}
      {!view?<section className="t-panel t-arena-brief" aria-label="Prepare Tactical Arena squad">
        {state.competition?<nav className="t-arena-row" aria-label="Arena sections">
          {([["battle","Battle"],["build","My Build"],["history","Battle History"],
            ...(state.leaderboard?[["ranking","Ranking"]] as const:[])] as const).map(([key,label])=>
            <button key={key} type="button" className={`t-btn${screen===key?" t-btn-primary":""}`} disabled={busy}
              aria-pressed={screen===key} onClick={()=>openTab(key)}>{label}</button>)}
        </nav>:null}
        <h2>{screen==="build"?"My Build":screen==="history"?"Battle History":screen==="ranking"?"Ranking":"Prepare your squad"}</h2>
        {startsPaused?<p>New duels are paused. Accepted duels can still be resumed.</p>
          :screen==="ranking"&&state.leaderboard?<Ranking board={state.leaderboard} busy={busy} onChallenge={challenge}/>:screen==="history"?
          <section aria-label="Recent duels">
            {state.competition?.history.length?<ol className="t-arena-history">{state.competition.history.map(h=>
              <li key={h.id}>
                <strong>{h.direction==="defense"?"Defense":h.training?"Training":"Attack"} · {h.result==="victory"?"Victory":h.result==="defeat"?"Defeat":"Draw"}</strong>
                <p>{h.opponent} · Relay {h.you} – {h.rival}</p>
                <div className="t-arena-row">
                  {h.challenge?<button type="button" className="t-btn t-btn-primary" disabled={busy} onClick={()=>challenge(h.challenge!)}>{h.direction==="defense"?"Counter-challenge":"Rematch"}</button>:null}
                  {h.revision!==null?<button type="button" className="t-btn" disabled={busy} onClick={()=>openReplay(h.id,h.revision!)}>Replay duel</button>:null}
                </div>
              </li>)}</ol>:<p>No recent duels yet. Start a battle or publish your build to receive challenges.</p>}
          </section>:<>
          <div role="group" aria-label="Squad slots" className="t-arena-picks">
            {[0,1,2].map(i=>{const id=squad[i];const opt=state.challenger.options.find(o=>o.id===id);
              return <button type="button" key={i} disabled={busy||i===0} aria-expanded={slot===i}
                aria-label={`Squad slot ${i+1}: ${opt?.name??"Empty"}`} onClick={()=>setSlot(slot===i?null:i)}>
                <span className="t-arena-portrait">{opt?<Portrait src={preview?.ally[i]?.portrait??rosterPortrait(id)}/>:<Plus aria-hidden/>}</span>
                <span>{opt?.name??"Fill slot"}</span>
              </button>;
            })}
          </div>
          {slot!==null?<div role="group" aria-label="Available fighters" className="t-arena-reserves">
            {state.challenger.options.filter(o=>o.id!=="alpha").map(o=><button className="t-btn" key={o.id}
              disabled={busy||squad.some((id,i)=>id===o.id&&i!==slot)}
              onClick={()=>{const next=[...squad];next[slot]=o.id;setSquad(next.filter(Boolean));setConfirmPublish(false);setSlot(null);}}>
              <span className="t-arena-portrait"><Portrait src={rosterPortrait(o.id)}/></span>{o.name}
            </button>)}
          </div>:null}
          {!squadReady?<p className="t-arena-fine">Choose an eligible fighter for each slot. An old companion slot does not change automatically.</p>:null}
          {screen==="battle"?<>
          <label className="t-arena-opponent">Opponent
            <select value={opponentId} disabled={busy} onChange={e=>setOpponent(e.currentTarget.value)}>
              {!opponents.length?<option value="">No challenge available</option>:null}
              {opponents.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          {opponents.length&&!opponents.some(o=>!o.training)?<p className="t-arena-fine">No player squads yet. Training squads are ready.</p>:null}
          {!preview&&enemy?.composition.length?<p className="t-arena-fine">{enemy.composition.join(" · ")}</p>:null}
          {enemy&&!enemy.training?<p className="t-arena-fine">Challenge a saved player squad controlled by AI, not a live player.</p>:null}
          </>:null}

          {currentPreview?.error?<>
            <p role="alert">{currentPreview.error} <small>({currentPreview.code})</small></p>
            <button className="t-btn" disabled={busy} onClick={()=>setPreviewRetry(n=>n+1)}>Retry build preview</button>
          </>:ready&&!preview?<p role="status">Checking squad…</p>:null}
          {screen==="battle"?<>
          <p className="t-arena-objective"><Flag aria-hidden/><span><strong>Control the relay</strong><small>Hold more marked tiles at round end. First to 3 wins.</small></span></p>
          {preview?.ranking?<p role="status" className="t-arena-rank-mode" data-rated={preview.ranking.rated}>
            {preview.ranking.rated?"Ranked duel":preview.ranking.reason==="pair_limit"?"Unranked · Pair limit reached":
              preview.ranking.reason==="rating_gap"?"Unranked · Rating gap":preview.ranking.reason==="training"?"Training · Unranked":"Unranked"}
          </p>:null}
          <div className="t-arena-row">
            <button type="button" className="t-btn t-btn-primary" disabled={busy||!ready||!preview||!!match&&!match.result} onClick={()=>void transact(async()=>{
              try{
                const next=await startArenaMatch(opponentId,squad,preview?.ranking?.rated);
                if(alive.current){setState(s=>({...s,match:next}));setShowMatch(true);}
              }catch(e){
                if(alive.current&&e instanceof FoundationProgressionError&&e.code==="ranking_status_changed")setPreviewRetry(n=>n+1);
                throw e;
              }
            },true)}>Deploy</button>
            <button type="button" className="t-btn" disabled={busy} onClick={()=>void transact(async()=>{const s=await loadArenaState();if(alive.current){setState(s);setHistoryRival(null);if(!s.opponents.some(o=>o.id===opponentId))setOpponent(s.opponents[0]?.id??"");}})}>Refresh opponents</button>
          </div>
          <div className="t-arena-compositions"><Composition side="ally" name="Your build" units={preview?.ally??[]}/><Composition side="enemy" name="Opponent" units={preview?.enemy??[]}/></div>
          </>:<>
            <Composition side="ally" name="Current lineup" units={preview?.ally??[]}/>
            <button type="button" className="t-btn t-btn-primary" disabled={busy||!preview} onClick={()=>void transact(async()=>{
              const s=await saveArenaBuild(squad);if(alive.current){setState(s);setNotice("Build saved privately.");}
            })}>Save build</button>
          </>}
          {(screen==="build"||!state.competition)?<details open={screen==="build"?true:undefined} className="t-arena-snapshot"><summary>Your challenge snapshot</summary>
            <p>{state.published?"Your frozen squad is available as an AI opponent.":"Your squad is private unless you publish a frozen snapshot."} Publishing changes no equipment or progression.</p>
            {state.competition?.build.published?<p className="t-arena-fine">Published as <strong>{state.competition.build.published.name}</strong> · {state.competition.build.published.composition.join(" · ")}
              {!state.competition.build.published.available?" · Update to accept new challenges.":""}</p>:null}
            {state.published?<button className="t-btn" disabled={busy} onClick={()=>void transact(async()=>{const s=await setArenaPublished(false,[]);if(alive.current){setState(s);setNotice("Build withdrawn. Accepted duels are unchanged.");}})}>Remove snapshot</button>:null}
            {confirmPublish?<div className="t-arena-row"><button className="t-btn t-btn-primary" disabled={busy||!preview} onClick={()=>void transact(async()=>{const s=await setArenaPublished(true,squad);if(alive.current){setState(s);setConfirmPublish(false);setNotice("Build published for new challenges.");}})}>Confirm publication</button><button className="t-btn" disabled={busy} onClick={()=>setConfirmPublish(false)}>Cancel</button></div>:
              !state.published||state.competition?<button className="t-btn" disabled={busy||!preview} onClick={()=>setConfirmPublish(true)}>{state.published?"Update snapshot…":"Publish snapshot…"}</button>:null}
          </details>:null}
        </>}
        {match&&!match.result?<button className="t-btn t-btn-primary" disabled={busy} onClick={()=>setShowMatch(true)}>Resume confirmed duel</button>:null}
      </section>:<>
      <section className="t-panel t-arena-battle" aria-label={replay?"Recorded duel replay":"Tactical Arena battlefield"}>
        <div className="t-arena-row t-arena-status"><div><strong>{replay?"Recorded replay":terminal?"Duel finished":`ROUND ${view.battle.round}`}</strong>
          <span>{replay||terminal?null:unit?` · ${arenaName(unit.name)} to act`:""}</span></div><b aria-label="Relay score">Relay {score}</b></div>
        <Board view={view} choices={replay?[]:choices} busy={busy} chosen={chosen} onCommand={submit} tape={replay?`${replayId}:replay`:`${match?.id}:live`}/>
        <div className="t-arena-hp-rack" aria-label="Squad health">
          {(["ally","enemy"] as const).map(team=><section key={team} data-side={team} aria-label={team==="ally"?"Your squad health":"Opponent squad health"}>
            <strong>{team==="ally"?"YOUR SQUAD":"OPPONENT"}</strong><ul>
            {view.battle.units.filter(u=>u.team===team).map(u=><li key={u.id}><span>{arenaName(u.name)}</span>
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
              onClick={()=>{if(c.type==="skip")submit(c);else setChosen(chosen===group(c)?null:group(c));}}>{icon?<img src={icon} alt="" aria-hidden/>:null}{c.name}</button>;
          })}
          </div>
          {immediate?<button className="t-btn t-btn-primary" disabled={busy} onClick={()=>submit(immediate)}>Use {immediate.name}</button>:null}
          {chosen&&!immediate?<div className="t-arena-touch-hint"><span>{chosen==="move"?"Tap a marked tile.":"Tap a marked fighter."}</span>
            <details><summary>List legal targets</summary><div className="t-arena-row">
              {choices.map(c=><button key={legal.indexOf(c)} type="button" className="t-btn" disabled={busy} onClick={()=>submit(c)}>
                {c.type==="move"?`Column ${c.c+1}, row ${c.r+1}`:c.type==="skill"?view.battle.units.find(u=>u.id===c.targetId)?.name??c.name:c.name}
              </button>)}
            </div></details></div>:null}
          <p role="status">{busy?"Confirming turn…":lastEvent>=0?battleEvent(view,lastEvent):"Choose a legal action or end your turn."}</p>
        </div>:null}
      </section>
      {terminal&&!replay?<section className="t-panel t-arena-result" aria-label="Duel result">
        <h2>{terminal.outcome==="victory"?"Victory":terminal.outcome==="defeat"?"Defeat":"Draw"}</h2>
        <p>Confirmed by Tactical Arena · Round {terminal.round} · Relay {score} · No rewards</p>
        {match?.ranking?.change?<p className="t-arena-ranking-you" aria-label="Rating change">
          <strong>{match.ranking.change.delta>=0?"+":""}{match.ranking.change.delta} rating</strong>
          <span>{match.ranking.change.points} pts · #{match.ranking.change.position} when settled</span></p>:null}
        <ol>{view.log.map((_,i)=>i).slice(-8).map(i=><li key={i}>{battleEvent(view,i)}</li>)}</ol>
        <div className="t-arena-row"><button className="t-btn" disabled={busy||!match} onClick={()=>{if(match)openReplay(match.id,match.revision);}}>Replay duel</button>
          {state.enabled?<button className="t-btn t-btn-primary" disabled={busy} onClick={()=>{setShowMatch(false);setError("");}}>Choose another opponent</button>:null}</div>
      </section>:null}
      </>}
    </div>
  </div>;
}
