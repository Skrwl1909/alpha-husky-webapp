import {sfx, unlockAudio} from "../audio";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { ChevronLeft, Crosshair, Flag, PawPrint, Plus } from "lucide-react";
import { STATUS_SHORT } from "../combat/effects";
import { cellKey, FIELD_PROJECTION, fieldPercentForGrid } from "../combat/movement";
import { missionBattlefield, getMissionDef } from "../data/operations";
import { getSkill } from "../data/skills";
import type { CombatUnit } from "../combat/types";
import { confirmedSkillCue } from "./confirmedSkillCue";
import { ConfirmedSkillFx } from "./ConfirmedSkillFx";
import { Token } from "./Battle";
import { SkinnedActor,useBattleSkinArt,type BattleSkin } from "./combatPresentation/SkinnedActor";
import { tacticalHybridEnabled,useTacticalMotionPolicy } from "./combatPresentation/TacticalHybrid";
import { arenaDefaultAppearance,arenaOwnSkinKey,confirmedArenaEdges,confirmedArenaOwnKnockout,isArenaLocalAppearanceSlot } from "./combatPresentation/arenaPresentation";
import { resolveIdentityArt } from "../host/identityArt";
import { IdentityImage } from "./PlayerIdentity";
import { useBattleStore } from "../store/battleStore";
import { resolvePlayerIdentity } from "../host/identity";
import { unitPresence } from "./unitVisual";
import type {ConfirmedTraversal} from "./combatPresentation/motion";
import { cellTouchStyle } from "./battlePresentation";
import { tacticalActionImageForCommand, tacticalActionImageForSkill } from "./tacticalActionIcons";
import { arenaRosterArt, commandArenaMatch, loadArenaReplay, loadArenaState, previewArenaMatch, saveArenaBuild, setArenaPublished, startArenaMatch,
  type ArenaLegal, type ArenaMatch, type ArenaOpponent, type ArenaReplay, type ArenaRosterUnit, type ArenaState, type ArenaView, type ArenaLeaderboard, type ArenaPreview } from "../host/tacticalArena";
import { CACHE_KEY } from "../version";
import { FoundationProgressionError } from "../host/foundationProgression";

const relayDiscoveryArt="/images/tactical_ops/presentation/command_deck/operations/alpha_wartable_dead_relay_v1.webp";
const relayCrest="/images/tactical_ops/presentation/command_deck/mission_emblems/alpha_emblem_hold_v1_256.webp";
const baseAlphaArt="/images/tactical_ops/alpha.png";
const rosterPortrait=(id:string)=>arenaRosterArt[id==="alpha"?"alpha":id==="ally-02"?"skirmisher":id==="ally-03"?"support":""];
const arenaName=(name:string)=>name==="ALPHA"?"Howler":name;
const group=(c:ArenaLegal)=>c.type==="skill"?c.skillId:c.type;
function skillHint(id:string){try{return getSkill(id).desc;}catch{return null;}}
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
export function loadArenaStyle(){
  return arenaStyle??=new Promise<void>((resolve,reject)=>{
    const link=document.createElement("link");
    link.rel="stylesheet";
    link.href="/css/tactical_arena_v1.css?v="+CACHE_KEY;
    link.integrity="sha256-N4PZUjMbz44FoQJhFDvhBsb2kvczmtZzcCeqQjEbSIo=";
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
  if(!state?.enabled&&!resumable&&!error)return null;
  return <section className="t-panel t-arena-entry t-arena-discovery" data-placement={command?"command":"challenges"}
    data-resumable={resumable||undefined} aria-label="Tactical Arena">
    <img className="t-arena-discovery-art" src={relayDiscoveryArt} alt="" decoding="async" onError={e=>{e.currentTarget.hidden=true;}}/>
    <span className="t-arena-discovery-crest" aria-hidden><img src={relayCrest} alt="" decoding="async"/></span>
    <div className="t-arena-discovery-copy">
      <span className="t-kicker">{resumable?"DUEL IN PROGRESS":"3 VS 3 · RELAY CONTROL"}</span>
      <h2>Tactical Arena</h2>
      <p>{resumable?"Return to your last confirmed turn.":"Train your squad or challenge a saved player build. No live opponent needed."}</p>
      {error?<><p role="alert">{error}</p><button className="t-btn" onClick={()=>retry(n=>n+1)}>Retry Tactical Arena</button></>:state?<button className="t-btn t-btn-primary" onClick={()=>onOpen(state)}>{resumable?"Resume Tactical Arena":"Open Tactical Arena"}</button>:null}
    </div>
  </section>;
}

// Only exact frozen catalog art can opt into a Pet Arena motion sheet.
function motionSheet(sprite?:string){
  if(sprite==="/images/pet_progression/v1/icywolf_alpha.webp")return "/images/pet_arena/motion-v2/icywolf_alpha-shoulder-pilot-1.webp";
  if(sprite==="/images/pet_progression/v1/husky_alpha.webp")return "/images/pet_arena/motion-v2/husky_alpha-7.webp";
}
function compactMotion(){
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!document.querySelector("html.ah-perf-lite,body.ah-perf-lite");
}
type OwnAtlasSnapshot={tape:string;skin:BattleSkin};
type ConfirmedKnockout=NonNullable<ReturnType<typeof confirmedArenaOwnKnockout>>;
type ReceiptKnockout=ConfirmedKnockout&{skin:BattleSkin;downStartMs:number};
function Board({view,choices,busy,chosen,onCommand,tape,steps,onBoardAtlas}:{view:ArenaView;choices:ArenaLegal[];busy:boolean;chosen:string|null;onCommand:(c:ArenaLegal)=>void;tape:string;steps?:Record<string,ConfirmedTraversal>;onBoardAtlas:RefObject<OwnAtlasSnapshot|null>}){
  const hybrid=tape.endsWith(":live")&&tacticalHybridEnabled();
  const standardHybrid=useTacticalMotionPolicy(hybrid);
  // Freeze this presentation choice per live board/match. Never applied to
  // either side in historical playback or to custom art in an Arena DTO.
  const key=useMemo(()=>(hybrid?arenaOwnSkinKey(resolvePlayerIdentity(),true):null),[tape,hybrid]);
  const last=useRef({tape,length:view.log.length});
  const [cue,setCue]=useState<{windup:boolean;view:ArenaView;rows:ArenaView["log"]}>();
  useEffect(()=>{
    const prior=last.current;
    last.current={tape,length:view.log.length};
    setCue(undefined);
    if(prior.tape!==tape||prior.length>=view.log.length)return;
    // Split a returned counterattack from the first skill. Never queue input,
    // and cancel both beats on a newer confirmation or a replay seek.
    const batch=view.log.slice(prior.length);
    const animated=(hybrid?standardHybrid:!compactMotion())&&!view.result;
    const first=batch.findIndex(row=>row.skillId);
    const reply=animated&&first>=0?batch.findIndex((row,i)=>i>first&&row.skillId):-1;
    const groups=reply<0?[batch]:[batch.slice(0,reply),batch.slice(reply)];
    const timers:number[]=[];
    groups.forEach((rows,i)=>{
      const windup=animated&&rows.some(row=>row.skillId);
      const start=i*375;
      if(windup)timers.push(window.setTimeout(()=>setCue({view,rows,windup:true}),start));
      timers.push(window.setTimeout(()=>{
        setCue({view,rows,windup:false});
        if(tape.endsWith(":replay"))return;
        const events=rows.flatMap(row=>row.events);
        if(view.result)sfx(view.result.outcome==="victory"?"win":view.result.outcome==="defeat"?"lose":"turn");
        else if(rows.some(row=>row.command==="score"))sfx("turn");
        else if(events.some(e=>e.type==="damage"))sfx("hit");
        else if(events.some(e=>e.type==="heal"))sfx("heal");
        else if(rows.some(row=>row.skillId))sfx("guard");
        else if(rows.some(row=>row.command==="move"))sfx("move");
      },start+(windup?105:0)));
    });
    timers.push(window.setTimeout(()=>setCue(undefined),reply<0?575:950));
    return ()=>timers.forEach(id=>window.clearTimeout(id));
  },[view,tape,hybrid,standardHybrid]);
  const cues=cue?.view===view?cue.rows:[];
  const windup=!!cue?.windup&&cue.view===view;
  const resolved=cues.flatMap(row=>row.events.map(event=>({event,row})));

  const scored=cues.find(row=>row.command==="score")?.events.find(e=>e.type==="ticker")?.text;
  const {battle,cols,rows,zone}=view;
  // Arena log rows contain confirmed recipients but not positional snapshots. Never draw
  // a historical ray from a fighter who moved in a later row in the same response.
  const laterMoves=(row:ArenaView["log"][number])=>new Set(view.log.slice(view.log.lastIndexOf(row)+1)
    .filter(r=>r.command==="move").map(r=>r.actorId));
  const actorIds=new Set(cues.filter(row=>row.skillId&&!laterMoves(row).has(row.actorId)).map(row=>row.actorId));
  const cueRows=cues.flatMap((row,index)=>{
    const actor=battle.units.find(u=>u.id===row.actorId);
    if(!actor||!row.skillId)return [];
    const moved=laterMoves(row);
    if(moved.has(actor.id))return [];
    const cue=confirmedSkillCue(row.skillId,actor,row.events);
    if(!cue)return [];
    const targets=cue.targets.filter(target=>!moved.has(target.id));
    return targets.length?[{index,team:row.team,cue:{...cue,targets}}]:[];
  });
  const skillCue=cueRows.find(row=>row.team==="ally")??cueRows.at(-1);

  const atlas=useBattleSkinArt(arenaDefaultAppearance);
  const ownAtlas=useBattleSkinArt({equippedBattleSkinKey:key??undefined},standardHybrid&&
    battle.units.some(u=>isArenaLocalAppearanceSlot(u)&&u.sprite===baseAlphaArt),!busy&&!chosen&&!cues.length&&!view.result);
  useLayoutEffect(()=>{
    if(!ownAtlas||!standardHybrid||view.result||!battle.units.some(isArenaLocalAppearanceSlot))return;
    const snapshot={tape,skin:ownAtlas};
    onBoardAtlas.current=snapshot;
    return ()=>{if(onBoardAtlas.current===snapshot)onBoardAtlas.current=null;};
  },[ownAtlas,standardHybrid,view.result,battle.units,tape,onBoardAtlas]);
  const intents=new Map(choices.flatMap(c=>c.type==="move"?[[cellKey(c.c,c.r),c] as const]:[]));
  const targets=new Map(choices.flatMap(c=>c.type==="skill"&&c.targetId?[[c.targetId,c] as const]:[]));
  const place=(c:number,r:number)=>{const p=fieldPercentForGrid(c,r,cols,rows);return {left:`${p.x}%`,top:`${p.y}%`};};
  const active = battle.units.find(u=>u.id===battle.activeId);
  const living=battle.units.filter(u=>!u.defeated&&u.hp>0);
  const inside=living.filter(u=>zone.some(c=>c.c===u.c&&c.r===u.r));
  const allies=inside.filter(u=>u.team==="ally").length;
  const presence=new Set(inside.map(u=>u.team));
  const relaySide=presence.size===2?"contested":presence.has("ally")?"ally":presence.has("enemy")?"enemy":"neutral";
  const opponents=inside.length-allies;
  // Separate physical contest (both sides are present) from who would score
  // if those positions held. This never predicts a future opponent action.
  const relay=allies>opponents?"Your edge now":opponents>allies?"Opponent edge now":allies?"Tied · no edge":"Unoccupied";
  const relayCells=new Set(zone.map(({c,r})=>cellKey(c,r)));
  return <div className="t-arena-field-wrap" data-tactical-hybrid={hybrid||undefined} data-scored={!!scored||undefined} data-relay={relaySide} data-action={intents.size?"move":targets.size?"skill":"idle"}><div className="t-field t-arena-camera" aria-label="Duel battlefield">
    <img className="t-field-art" src={missionBattlefield(getMissionDef("field-relay-recovery")).art} alt=""/><div className="t-field-grade"/>
    <div className="t-grid" aria-hidden>{Array.from({length:cols*rows},(_,i)=><i key={i} style={place(i%cols,Math.floor(i/cols))}/>)}</div>
    {zone.map(({c,r})=>{
      const edge=(relayCells.has(cellKey(c,r-1))?"":"n")+(relayCells.has(cellKey(c+1,r))?"":"e")+
        (relayCells.has(cellKey(c,r+1))?"":"s")+(relayCells.has(cellKey(c-1,r))?"":"w");
      return <div key={cellKey(c,r)} className="t-hold-cell is-hold-area t-arena-relay-tile" data-edge={edge}
        aria-label="Relay control tile" style={{...place(c,r),width:`${(FIELD_PROJECTION.right-FIELD_PROJECTION.left)/Math.max(1,cols-1)}%`,height:`${(FIELD_PROJECTION.bottom-FIELD_PROJECTION.top)/Math.max(1,rows-1)}%`}}/>;
    })}
    {[...intents.values()].map(c=><button type="button" disabled={busy} key={cellKey(c.c,c.r)} className="t-hit t-cell-hit t-arena-move-target" style={{...place(c.c,c.r),...cellTouchStyle(c.r,cols,rows)} as CSSProperties} aria-label={`Move to column ${c.c+1}, row ${c.r+1}`} onClick={()=>onCommand(c)}><span aria-hidden>◆</span></button>)}
    {battle.units.map(u=>{
      const impact=resolved.find(({event})=>event.unitId===u.id&&(event.type==="damage"||event.type==="defeat"));
      const attacker=impact&&battle.units.find(other=>other.id===impact.row.actorId);
      const strike=cues.findIndex(row=>row.actorId===u.id&&row.skillId&&row.events.some(e=>e.type==="damage"));
      const recipient=cues[strike]?.events.find(e=>e.type==="damage")?.unitId;
      const moved=recipient?laterMoves(cues[strike]):undefined;
      const direction=recipient&&!moved?.has(u.id)&&!moved?.has(recipient)
        ?battle.units.find(other=>other.id===recipient):undefined;
      const contact=direction&&cues.find(row=>row.actorId===u.id&&["alpha-strike","alpha-rend","alpha-reach-rend"].includes(row.skillId??""))?.skillId;
      const local=hybrid&&isArenaLocalAppearanceSlot(u);
      const skin=local&&ownAtlas?ownAtlas:u.role==="alpha"&&u.sprite===baseAlphaArt?atlas:null;
      const path=hybrid?steps?.[u.id]:undefined;
      const mend=cues.find(row=>row.actorId===u.id&&row.skillId==="u03-mend"&&row.events.filter(e=>e.type==="heal"&&(e.amount??0)>0).length===1);
      const mendRecipient=mend?.events.find(e=>e.type==="heal"&&(e.amount??0)>0)?.unitId;
      const sinceMend=mend?laterMoves(mend):undefined;
      const mendTarget=mendRecipient&&!sinceMend?.has(mendRecipient)&&!sinceMend?.has(u.id)
        ?battle.units.find(other=>other.id===mendRecipient):undefined;
      const impactMoves=impact?laterMoves(impact.row):undefined;
      const stableHit=attacker&&!impactMoves?.has(attacker.id)&&!impactMoves?.has(u.id);

      return <Token key={u.id} unit={u} hybrid={hybrid} breathe={local&&standardHybrid&&!busy&&!chosen&&!cues.length}
        allyFactory={standardHybrid&&tape.endsWith(":live")&&!view.result&&u.team==="ally"}
        allyMendTarget={mendTarget} allyMendBeat={mendTarget?(windup?"windup":"contact"):undefined}
        traversal={path} presence={hybrid?unitPresence(u,battle.units,!!skin):0} impactKey={view.log.length} selected={active?.id===u.id&&!view.result} validTarget={targets.has(u.id)}
      targeting={Boolean(chosen&&chosen!=="move"&&targets.size)} attacking={actorIds.has(u.id)} hitReacting={!windup&&Boolean(impact)} hitFrom={attacker} allyHitStable={!!stableHit} facingTarget={direction} battleSkin={skin} inspecting={false} signalCarrier={false}
      idleTarget={battle.units.filter(e=>e.team!==u.team&&!e.defeated).sort((a,b)=>Math.hypot(a.c-u.c,a.r-u.r)-Math.hypot(b.c-u.c,b.r-u.r))[0]}
      arena={{cols,rows,busy,windup,
        compact:u.r===0||living.some(v=>v!==u&&Math.abs(v.c-u.c)+Math.abs(v.r-u.r)===1),
        stacked:living.some(v=>v.c===u.c&&v.r===u.r-1),
        strike:!!direction,
        motion:u.role==="companion"&&!compactMotion()?motionSheet(u.sprite):undefined,
        contactPose:contact==="alpha-strike"?"strike":contact?"rend":undefined,onTap:targets.has(u.id)?()=>onCommand(targets.get(u.id)!):undefined}}/>;
    })}
    {!windup&&skillCue&&<ConfirmedSkillFx key={tape+":"+view.log.length+":"+skillCue.index} cue={skillCue.cue} units={battle.units}
      project={(c,r)=>fieldPercentForGrid(c,r,cols,rows)} ms={460}/>}
    {!windup&&resolved.filter(({event})=>["damage","heal","defeat"].includes(event.type)).slice(-6).map(({event},i)=>{
      const target=battle.units.find(u=>u.id===event.unitId);
      if(!target)return null;
      const amount=typeof event.amount==="number"&&Number.isFinite(event.amount)?event.amount:null;
      return <span key={i} className="t-arena-effect" data-kind={event.type} style={place(target.c,target.r)} aria-hidden>
        {event.type==="defeat"?"×":event.type==="heal"?amount===null?"+":`+${amount}`:amount===null?"✦":`−${amount}`}
      </span>;
    })}
    {living.map(u=>{
      const crowded=living.some(v=>v.c===u.c&&v.r===u.r+1);
      const side=crowded?(u.c>=cols-2||living.some(v=>v.c===u.c+1&&v.r===u.r)?"left":"right"):undefined;
      const acting=u.id===active?.id&&!view.result, target=targets.has(u.id);
      return <i key={"marker:"+u.id} className="t-arena-marker" data-side={u.team} data-active={acting} data-target={target||undefined}
        data-role={u.role} data-crowded={side} data-status={u.statuses.length>0||undefined} data-guarding={u.statuses.some(st=>st.type==="GUARD")||undefined}
        style={{...place(u.c,u.r),zIndex:acting||target?99:crowded?80+u.r:7+u.r*4,"--arena-hp":Math.max(0,Math.min(100,100*u.hp/Math.max(1,u.maxHp)))+"%"} as CSSProperties} aria-hidden="true"><i/></i>;
    })}
  </div>{scored&&<strong className="t-duel-point">{scored}</strong>}<span className="t-arena-zone-label" aria-label={`Relay zone: ${allies} allies, ${opponents} opponents. ${relay}. Scored at round end.`}>Relay zone · {relay} <b>{allies} – {opponents}</b></span></div>;
}
function Portrait({src,skinKey,own=false}:{src?:string;skinKey?:string;own?:boolean}){
  const art=own?resolveIdentityArt({skinKey},{variant:"avatar"},true):{};
  return <IdentityImage src={art.src||art.fallbackSrc||src} fallbackSrc={art.fallbackSrc} emptyIcon />;
}
/** An opposing player build is deliberately anonymous in Tactical Arena. */
function lineupPortrait(unit:ArenaRosterUnit, humanRival:boolean): string|undefined {
  if(humanRival&&unit.role==="alpha")return undefined;
  return unit.portrait??arenaRosterArt[unit.role];
}
function Composition({name,units,side,commanderSkin,training=false}:{name:string;units:ArenaRosterUnit[];side:"ally"|"enemy";commanderSkin?:string;training?:boolean}){
  return <section className="t-arena-roster" data-side={side}><h3>{name}</h3>{units.length?<ul>{units.map((u,i)=><li key={i}>
    <div className="t-arena-preview-id"><span className="t-arena-portrait"><Portrait src={lineupPortrait(u,side==="enemy"&&!training)} own={side==="ally"&&u.role==="alpha"} skinKey={side==="ally"&&u.role==="alpha"?commanderSkin:undefined}/></span><strong>{arenaName(u.name)}</strong></div>
    <span>{u.hp} HP · {u.atk} ATK</span>
    <details><summary aria-label={`Inspect ${arenaName(u.name)} build`}>Build details</summary>
      <small>{u.discipline?u.discipline+" · ":""}{u.def==null?"":`${u.def} DEF · `}{u.spd} SPD · {u.move} MOVE</small>
      <ul className="t-arena-preview-skills">{u.skills.map((s,j)=>{const icon=s.id?tacticalActionImageForSkill(s.id):null;return <li key={j}>{icon?<img src={icon} alt="" />:<Crosshair aria-hidden/>}{knownSkillName(s.name)}</li>;})}</ul>
    </details></li>)}</ul>:<p>{side==="ally"?"Choose three fighters.":"Choose a rival."}</p>}</section>;
}
function battleEvent(view:ArenaView,index:number,brief=false){
  const row=view.log[index];
  const actor=view.battle.units.find(u=>u.id===row.actorId);
  const who=actor?(actor.team==="ally"?"Your ":"Rival ")+arenaName(actor.name):"Relay";
  const effects=row.events.flatMap(e=>{
    if(!["damage","heal","status","defeat","ticker"].includes(e.type))return [];
    if(e.type==="ticker"&&row.events.some(event=>["damage","heal","status","defeat"].includes(event.type)))return [];
    const target=view.battle.units.find(u=>u.id===e.unitId);
    const amount=typeof e.amount==="number"&&Number.isFinite(e.amount)?e.amount:null;
    const detail=e.type==="damage"?amount===null?"Hit":`${amount} damage`:e.type==="heal"?amount===null?"Healed":`${amount} healing`:e.text||e.type;
    return [target?`${detail} · ${target.team==="ally"?"your":"rival"} ${arenaName(target.name)}`:detail];
  });
  const action=row.skillId?knownSkillName(row.skillId):row.command==="skip"?"Held":row.command==="score"?"Scored":row.command==="move"?"Moved":"Activated";
  if(brief&&effects.length>2){
    const targets=new Set(row.events.filter(e=>["status","damage","heal","defeat"].includes(e.type)&&e.unitId).map(e=>e.unitId));
    const labels=[...new Set(row.events.filter(e=>e.type==="status"&&e.text).map(e=>e.text))];
    if(targets.size>1&&labels.length&&row.events.every(e=>e.type!=="damage"&&e.type!=="heal"&&e.type!=="defeat"))
      return `${who} · ${action} · ${targets.size} units · ${labels.join(" / ")}`;
    return `${who} · ${action} · ${effects[0]} · +${effects.length-1} more`;
  }
  return `R${row.round} · ${who} · ${action}${effects.length?" · "+[...new Set(effects)].join(" / "):""}`;
}
/** Only existing, server-confirmed Arena positions are rendered. Rivals are
 * deliberately anonymous at the art level; this DTO carries no equipped art,
 * frames or titles. Never paint a default Alpha skin or award as their own. */
function Ranking({board,busy,onChallenge,ownSkin}:{board:ArenaLeaderboard;busy:boolean;onChallenge:(r:ArenaOpponent)=>void;ownSkin?:string}){
  const rankFormat=(n:number)=>n.toLocaleString("en-US");
  const count=new Map<number,number>();
  board.rows.forEach(r=>count.set(r.position,(count.get(r.position)??0)+1));
  const confirmed=board.rows.filter(r=>count.get(r.position)===1);
  const podium=confirmed.filter(r=>r.position>=1&&r.position<=3);
  const others=confirmed.filter(r=>r.position>3);
  const row=(entry:ArenaLeaderboard["rows"][number],index:number)=>(
    <li key={entry.position+":"+index} value={entry.position} data-you={entry.you} data-place={entry.position}>
      <b aria-label={`Position ${entry.position}`}>#{rankFormat(entry.position)}</b>
      <div className="t-arena-player-id">
        {entry.you&&ownSkin?<span className="t-arena-portrait" aria-hidden="true"><Portrait own skinKey={ownSkin}/></span>:null}
        <strong>{entry.you?"You":entry.name}</strong>
      </div>
      <span>{rankFormat(entry.points)} pts</span>
      {entry.challenge?<button className="t-btn" disabled={busy} onClick={()=>onChallenge(entry.challenge!)}
        aria-label={`Challenge ${entry.name}`}>Fight</button>:null}
    </li>);
  return <section aria-label="Tactical Arena ranking" className="t-arena-ranking t-arena-rpg-rank">
    <style>{`
      .t-arena-rpg-rank .t-arena-rank-heading{
        min-height:92px;display:flex;flex-direction:column;justify-content:flex-end;
        border-color:#b28d5266;background:linear-gradient(90deg,#0c151c 4%,#0c151cbb 54%,#14191b30),url("/images/tactical_ops/presentation/command_deck/operations/alpha_wartable_dead_relay_v1.webp") right center/cover no-repeat;
        border-radius:3px;padding:11px;color:#ffe2a1;
      }
      .t-arena-rpg-rank .t-arena-rank-heading p{font-size:10px;letter-spacing:.11em}
      .t-arena-rpg-rank .t-arena-ranking-you{align-items:center;border-radius:3px;padding:10px;border-left:3px solid #9edbea;background:#10222a;font-size:12px}
      .t-arena-rpg-rank .t-arena-ranking-you strong{font-size:16px;color:#d5f2ef}
      .t-arena-rpg-rank .t-arena-podium li,.t-arena-rpg-rank .t-arena-rank-list li{border-radius:4px;padding-inline:6px}
      .t-arena-rpg-rank .t-arena-player-id{justify-content:center;min-width:0;white-space:normal;overflow-wrap:anywhere}
      .t-arena-rpg-rank .t-arena-player-id strong{min-width:0;overflow-wrap:anywhere;white-space:normal}
      .t-arena-rpg-rank .t-arena-rank-list li{grid-template-columns:auto minmax(0,1fr) auto}
      .t-arena-rpg-rank .t-arena-rank-list .t-arena-player-id{justify-content:flex-start}
      .t-arena-rpg-rank .t-arena-rank-list li>span,.t-arena-rpg-rank .t-arena-podium li>span{font-variant-numeric:tabular-nums;white-space:nowrap}
      .t-arena-rpg-rank .t-arena-rank-list li button{min-height:44px}
    `}</style>
    <header className="t-arena-rank-heading"><p>TACTICAL ARENA · RATED DUELS</p><h3>Hall of Champions</h3></header>
    {board.self?<p className="t-arena-ranking-you">Your position <strong>#{rankFormat(board.self.position)} · {rankFormat(board.self.points)} pts</strong></p>:
      <p className="t-arena-fine">Complete a ranked duel to place.</p>}
    {confirmed.length?<>
      {podium.length?<ol className="t-arena-podium" aria-label="Top 3">{podium.map(row)}</ol>:null}
      {others.length?<ol className="t-arena-rank-list" start={others[0].position} aria-label="Other ranked players">{others.map(row)}</ol>:null}
    </>:<p>No ranked finishers yet. Find a player squad to earn a place.</p>}
    <p className="t-arena-fine">Challenge an AI-controlled saved squad. Defense does not change your rating.</p>
  </section>;
}
export function TacticalArena({initial,onExit,defense}:{initial:ArenaState;onExit:()=>void;defense?:{id:string;pending:boolean}}){
  const ownSkin=useBattleStore(s=>s.identity.equippedBattleSkinKey)||undefined;
  const [state,setState]=useState(initial);
  const [opponentId,setOpponent]=useState(initial.opponents[0]?.id??"");
  const [squad,setSquad]=useState(initial.competition?.build.savedSquadIds??initial.challenger.squadIds);
  const [screen,setScreen]=useState<"battle"|"build"|"history"|"ranking">(defense?"history":"battle");
  const [historyRival,setHistoryRival]=useState<ArenaOpponent|null>(null);
  const [notice,setNotice]=useState(defense?.pending&&!initial.competition?.history.some(h=>h.id===defense.id&&h.direction==="defense")
    ? "Your published squad defends with AI. The result appears here when the duel finishes." : "");
  const [previewState,setPreview]=useState<{
    key:string; value?:ArenaPreview; error?:string; code?:string
  }|null>(null);
  const [previewRetry,setPreviewRetry]=useState(0);
  const [showMatch,setShowMatch]=useState(!defense&&Boolean(initial.match));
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
  const boardAtlas=useRef<OwnAtlasSnapshot|null>(null);
  const transition=useRef<{match:ArenaMatch;steps:Record<string,ConfirmedTraversal>;
    knockout?:ConfirmedKnockout;finish?:ReceiptKnockout}|null>(null);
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
      if(confirmPublish){setConfirmPublish(false);return;}
      if(!showMatch&&screen!=="battle"){setScreen("battle");return;}
      onExit();
    };
    window.addEventListener("keydown",back);
    return ()=>window.removeEventListener("keydown",back);
  },[onExit,replay,chosen,slot,screen,showMatch,confirmPublish]);
  const legal=useMemo(()=>match?.legal??[],[match]);
  const menu=useMemo(()=>Array.from(new Map(legal.map(c=>[group(c),c] as const)).values()),[legal]);
  const choices=legal.filter(c=>group(c)===chosen);
  const selectedOrder=choices[0];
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
    try{unlockAudio();}catch{/* Audio may be unavailable inside a WebView. */}
    setChosen(null);
    void transact(async()=>{
      const next=await commandArenaMatch(match,command);
      if(alive.current){
        const knockout=confirmedArenaOwnKnockout(match,next)??undefined;
        const current=boardAtlas.current;
        let finish:ReceiptKnockout|undefined;
        if(next.result&&current?.tape===`${match.id}:live`&&!compactMotion()){
          if(knockout)finish={...knockout,skin:current.skin,downStartMs:0};
          else if(transition.current?.match===match&&transition.current.knockout){
            // Only continue an animation visibly in progress at the last
            // accepted revision. Never replay a previously completed knockout.
            const frame=screenRef.current?.querySelector<HTMLElement>(
              '.t-arena-battle:not([hidden]) .t-token.ally.alpha canvas[data-unit-pose="down"]'
            )?.dataset.unitFrame;
            if(frame==="17"||frame==="18")finish={...transition.current.knockout,skin:current.skin,downStartMs:frame==="18"?70:0};
          }
        }
        transition.current={match:next,steps:tacticalHybridEnabled()?confirmedArenaEdges(match,next):{},knockout,finish};
        setState(s=>({...s,match:next}));
      }
    },true);
  };
  const screenRef=useRef<HTMLDivElement>(null);
  const openTab=(next:typeof screen)=>{
    setSlot(null);setConfirmPublish(false);setError("");setNotice("");setScreen(next);
    if(next==="history"||next==="ranking")void transact(async()=>{
      const refreshed=await loadArenaState();
      if(alive.current){setState(refreshed);
        if(next==="ranking"&&!refreshed.leaderboard){setScreen("battle");setNotice("Rankings are currently unavailable.");}
      }
    });
  };
  const challenge=(rival:ArenaOpponent)=>{
    setHistoryRival(rival);setOpponent(rival.id);openTab("battle");
  };
  const openReplay=(id:string,revision:number)=>void transact(async()=>{
    if(transition.current)transition.current.finish=undefined;
    const r=await loadArenaReplay({id,revision});
    if(alive.current){setReplayId(id);setReplay(r);setReplayIndex(0);}
  });
  const terminal=showMatch&&match?.result;
  const trainingAfterLoss=terminal&&terminal.outcome==="defeat"&&state.enabled&&squadReady
    ? (state.opponents.find(o=>o.training&&o.id!==opponentId)??state.opponents.find(o=>o.training)) : undefined;
  const reviewTraining=()=>{
    if(!trainingAfterLoss||busy)return;
    setHistoryRival(null);setOpponent(trainingAfterLoss.id);setChosen(null);
    openTab("battle");setShowMatch(false);
  };
  const view=replay?replay.frames[replayIndex]:showMatch?match:null;
  const finish=terminal&&!replay&&!compactMotion()&&transition.current?.match===match?transition.current?.finish:null;
  const phase=!view?"prepare":replay?"replay":terminal?"result":"combat";
  useEffect(()=>{screenRef.current?.scrollTo({top:0});},[phase,screen]);
  const unit=view?.battle.units.find(u=>u.id===view.battle.activeId);
  const startsPaused=!state.enabled;
  const published=state.competition?.build.published;
  const snapshotStatus=!state.published?"Private — not published":published?.available===false?"Published — not accepting new challenges":"Published — available to challenge";
  const score=view?`${view.score.ally} – ${view.score.enemy}`:"";
  const hosts=window as Window & {PackSignal?:{preferencesAvailable?:()=>boolean};HomeNav?:{openArenaAlerts?:()=>boolean};TacticalOps?:{close?:()=>void}};
  const arenaAlerts=()=>{if(hosts.PackSignal?.preferencesAvailable?.()){hosts.TacticalOps?.close?.();hosts.HomeNav?.openArenaAlerts?.();}};
  const snapshot= <section className="t-arena-snapshot" aria-label="Squad publication">
    <p className="t-arena-lineup-cap"><strong>Defense squad</strong><span>{snapshotStatus}</span></p>
    <p className="t-arena-fine">Publish a copy of your current lineup, tactical stats and skills. Other players can challenge it while you’re away; AI takes your turns. Your equipment and progression stay unchanged.</p>
    {published?<p className="t-arena-fine"><strong>{published.name}</strong> · {published.composition.join(" · ")}
      {published.available===false?" · Update to accept new challenges.":""}</p>:null}
    {published?.freshness==="outdated"?<p className="t-arena-fine" role="status"><strong>Published build is out of date.</strong> Update to use your current squad for new challenges. Accepted duels and replays keep the original copy.
      {published.statChanges.length?<small> Projected stats, published → current: {published.statChanges.map(d=>`${d.unit==="alpha"?"Alpha":"Companion"} ${d.stat.toUpperCase()} ${d.published} → ${d.current}`).join(" · ")}.</small>:null}</p>:null}
    {confirmPublish?<div role="group" aria-label="Review publication">
      <p className="t-arena-fine"><strong>{state.published?"Replace your defense squad?":"Let other players challenge this squad?"}</strong> {preview?.ally.map(unit=>arenaName(unit.name)).join(" · ")}</p>
      <div className="t-arena-row"><button type="button" className="t-btn t-btn-primary" disabled={busy||!preview} onClick={()=>void transact(async()=>{
        const s=await setArenaPublished(true,squad);if(alive.current){setState(s);setConfirmPublish(false);setNotice("Build published for new challenges.");}
      })}>Confirm publication</button><button type="button" className="t-btn" disabled={busy} onClick={()=>setConfirmPublish(false)}>Cancel</button></div>
    </div>:<div className="t-arena-row">
      {!state.published||state.competition?<button type="button" className="t-btn t-btn-primary" disabled={busy||!preview} onClick={()=>setConfirmPublish(true)}>{state.published?"Update snapshot…":"Publish squad…"}</button>:null}
      {screen==="build"?<button type="button" className="t-btn" disabled={busy||!preview} onClick={()=>void transact(async()=>{
        const s=await saveArenaBuild(squad);if(alive.current){setState(s);setNotice("Build saved privately.");}
      })}>Save build</button>:null}
      {state.published?<button type="button" className="t-btn" disabled={busy} onClick={()=>void transact(async()=>{
        const s=await setArenaPublished(false,[]);if(alive.current){setState(s);setNotice("Build withdrawn. Accepted duels are unchanged.");}
      })}>Remove snapshot</button>:null}
    </div>}
    {state.competition?<p className="t-arena-fine">Defense results appear in Battle History. Defending does not change your rating.</p>:null}
    {state.published&&state.competition?<div className="t-arena-row">
      <button type="button" className="t-btn" disabled={busy} onClick={()=>openTab("history")}>See defense results</button>
      {hosts.HomeNav?.openArenaAlerts&&hosts.PackSignal?.preferencesAvailable?.()?<button type="button" className="t-btn" disabled={busy} onClick={arenaAlerts}>Arena alerts</button>:null}
    </div>:null}
  </section>;
  const lastEvent=view?view.log.reduce((last,row,i)=>row.command==="score"||row.events.some(e=>["damage","heal","defeat","status"].includes(e.type))?i:last,-1):-1;
  return <div className="t-fill t-arena-root" data-tactical-escape-owner>
    <div ref={screenRef} className="t-brief t-war-table-premium t-arena-screen" data-phase={phase}>
      <header className="t-panel t-arena-header"><div><span className="t-kicker">RELAY CONTROL</span><h1 className="t-title">TACTICAL ARENA</h1></div>
        <button type="button" className="t-btn" disabled={busy} onClick={onExit}><ChevronLeft aria-hidden/> War Table</button></header>
      {error?<p role="alert" className="t-wt-error">{error}</p>:null}
      {notice?<p role="status" className="t-arena-fine">{notice}</p>:null}
      {!view?<section className="t-panel t-arena-brief t-arena-staging" aria-label="Prepare Tactical Arena squad">
        {state.competition?<nav className="t-arena-row" aria-label="Arena sections">
          {([["battle","Battle"],["build","My Build"],["history","Battle History"],
            ...(state.leaderboard?[["ranking","Ranking"]] as const:[])] as const).map(([key,label])=>
            <button key={key} type="button" className={`t-btn${screen===key?" t-btn-primary":""}`} disabled={busy}
              aria-pressed={screen===key} onClick={()=>openTab(key)}>{label}</button>)}
        </nav>:null}
        {!startsPaused&&screen==="battle"&&state.competition&&hosts.HomeNav?.openArenaAlerts&&hosts.PackSignal?.preferencesAvailable?.()&&
          <button type="button" className="t-btn" disabled={busy} onClick={arenaAlerts}>Arena alerts</button>}
        {screen!=="ranking"?<div className="t-arena-staging-heading"><span className="t-kicker">{screen==="build"?"SQUAD CONTROL":"MATCH PREPARATION"}</span><h2>{screen==="build"?"My Build":screen==="history"?"Battle History":"Prepare your squad"}</h2></div>:null}
        {startsPaused?<p>New duels are paused. Accepted duels can still be resumed.</p>
          :screen==="ranking"&&state.leaderboard?<Ranking board={state.leaderboard} busy={busy} onChallenge={challenge} ownSkin={ownSkin}/>:screen==="history"?
          <section aria-label="Recent duels">
            {state.competition?.history.length?<ol className="t-arena-history">{state.competition.history.map(h=>
              <li key={h.id}>
                {defense?.id===h.id&&h.direction==="defense"?<span className="t-kicker">FROM YOUR ARENA SIGNAL</span>:null}
                <strong>{h.direction==="defense"?"Defense":h.training?"Training":"Attack"} · {h.result==="victory"?"Victory":h.result==="defeat"?"Defeat":"Draw"}</strong>
                <p className="t-arena-player-id"><span className="t-arena-portrait" aria-hidden="true"><Portrait /></span><span>{h.opponent} · Relay {h.you} – {h.rival}</span></p>
                <div className="t-arena-row">
                  {h.challenge?<button type="button" className="t-btn t-btn-primary" disabled={busy} onClick={()=>challenge(h.challenge!)}>{h.direction==="defense"?"Counter-challenge":"Rematch"}</button>:null}
                  {h.revision!==null?<button type="button" className="t-btn" disabled={busy} onClick={()=>openReplay(h.id,h.revision!)}>Replay duel</button>:null}
                </div>
              </li>)}</ol>:<p>No recent duels yet. Start a battle or publish your build to receive challenges.</p>}
          </section>:<>
          <p className="t-arena-lineup-cap" data-team="ally"><strong>Your squad</strong><span>Tap a slot to change fighters</span></p>
          <div role="group" aria-label="Squad slots" className="t-arena-picks">
            {[0,1,2].map(i=>{const id=squad[i];const opt=state.challenger.options.find(o=>o.id===id);
              return <button type="button" key={i} disabled={busy||i===0} aria-expanded={slot===i}
                aria-label={`Squad slot ${i+1}: ${opt?.name??"Empty"}`} onClick={()=>setSlot(slot===i?null:i)}>
                <span className="t-arena-portrait">{opt?<Portrait own={id==="alpha"} src={preview?.ally[i]?.portrait??rosterPortrait(id)} skinKey={id==="alpha"?ownSkin:undefined}/>:<Plus aria-hidden/>}</span>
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
          <label className="t-arena-opponent"><span className="t-arena-lineup-cap" data-team="enemy"><strong>Opponent</strong><span>{enemy?.training?"Training":enemy?"Player squad · AI-controlled":""}</span></span>
            <select aria-label="Opponent" value={opponentId} disabled={busy} onChange={e=>setOpponent(e.currentTarget.value)}>
              {!opponents.length?<option value="">No challenge available</option>:null}
              {opponents.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          </label>
          {opponents.length&&!opponents.some(o=>!o.training)?<p className="t-arena-fine">No published rivals yet. Try an unranked training duel{state.competition ? " or publish your squad in My Build" : ""}.</p>:null}
          <div className="t-arena-rivals" aria-label="Opponent lineup">{[0,1,2].map(i=>{
            const rival=preview?.enemy[i];
            return <div key={i}>
              <span className="t-arena-portrait"><Portrait src={rival?lineupPortrait(rival,!enemy?.training):undefined}/></span>
              <strong>{rival?arenaName(rival.name):enemy?.composition[i]??"—"}</strong>
            </div>;
          })}</div>
          {enemy&&!enemy.training?<p className="t-arena-fine">Challenge a saved player squad controlled by AI. No waiting for its owner.</p>:null}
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
          <details className="t-arena-intel">
            <summary>Compare squads & skills</summary>
            <div className="t-arena-compositions"><Composition side="ally" name="Your build" commanderSkin={ownSkin} units={preview?.ally??[]}/><Composition side="enemy" name="Opponent" training={enemy?.training} units={preview?.enemy??[]}/></div>
          </details>
          </>:<>
            {snapshot}
            <details className="t-arena-intel"><summary>View tactical stats & skills</summary>
              <Composition side="ally" name="Current lineup" commanderSkin={ownSkin} units={preview?.ally??[]}/>
              <p className="t-arena-fine">Gear and progression can change these values; raw stat gains may not cross a Tactical threshold.</p>
            </details>
          </>}
          {!state.competition&&screen==="battle"?<details className="t-arena-snapshot"><summary>Your challenge snapshot</summary>{snapshot}</details>:null}
        </>}
        {match&&!match.result?<button className="t-btn t-btn-primary" disabled={busy} onClick={()=>setShowMatch(true)}>Resume confirmed duel</button>:null}
      </section>:<>
      <section hidden={Boolean(terminal&&!replay)} className="t-panel t-arena-battle" aria-label={replay?"Recorded duel replay":"Tactical Arena battlefield"}>
        <div className="t-arena-row t-arena-status"><div><strong>{replay?"Recorded replay":terminal?"Duel finished":`Round ${view.battle.round}`}</strong>
          </div><span className="t-duel-goal">First to 3</span><b aria-label="Relay score">Relay <span>{view.score.ally}</span> – <span>{view.score.enemy}</span></b></div>
        <Board view={view} onBoardAtlas={boardAtlas} choices={replay?[]:choices} busy={busy} chosen={chosen} onCommand={submit} steps={!replay&&transition.current?.match===match?transition.current.steps:undefined} tape={replay?`${replayId}:replay`:`${match?.id}:live`}/>
        {replay?<><div className="t-arena-row">
          <button className="t-btn" disabled={replayIndex===0} onClick={()=>setReplayIndex(i=>i-1)}>Previous</button>
          <span role="status">{replayIndex+1} / {replay.frames.length}</span>
          <button className="t-btn" disabled={replayIndex+1===replay.frames.length} onClick={()=>setReplayIndex(i=>i+1)}>Next</button>
          <button className="t-btn" onClick={()=>setReplay(null)}>Close replay</button>
        </div><p role="status">{view.log.length?battleEvent(view,view.log.length-1,true):"Recorded starting formation"}</p></>:!terminal?<div className="t-arena-orders">
          <div className="t-arena-turn">
            {unit?<div>{unit.role==="companion"?<PawPrint aria-hidden/>:<Crosshair aria-hidden/>}<strong>{arenaName(unit.name)}</strong>
              {unit.statuses.slice(0,2).map(st=><small key={st.id}>{STATUS_SHORT[st.type]}</small>)}</div>:<strong>Choose an action</strong>}
            {unit?<span><i style={{width:Math.max(0,Math.min(100,unit.hp/Math.max(1,unit.maxHp)*100))+"%"}}/> <b>{unit.hp}/{unit.maxHp} HP</b></span>:null}
          </div>
          <div className="t-arena-row" aria-label="Legal orders" aria-busy={busy}>
          {menu.map(c=>{
            const icon=c.type==="skill"?tacticalActionImageForSkill(c.skillId):tacticalActionImageForCommand(c.type==="move"?"move":"skip");
            return <button type="button" className={`t-btn${chosen===group(c)?" t-btn-primary":""}`} key={group(c)} disabled={busy} aria-pressed={chosen===group(c)}
              onClick={()=>{if(c.type==="skip")submit(c);else setChosen(chosen===group(c)?null:group(c));}}>{icon?<img src={icon} alt="" aria-hidden/>:null}{c.name}</button>;
          })}
          </div>
          {selectedOrder?.type==="skill"&&<p className="t-duel-rule">{skillHint(selectedOrder.skillId)}</p>}
          {immediate?<button className="t-btn t-btn-primary" disabled={busy} onClick={()=>submit(immediate)}>Use {immediate.name}</button>:null}
          {chosen&&!immediate?<div className="t-arena-touch-hint"><span>{chosen==="move"?"Tap a marked tile.":"Tap a marked fighter."}</span>
            <details><summary>List legal targets</summary><div className="t-arena-row">
              {choices.map(c=><button key={legal.indexOf(c)} type="button" className="t-btn" disabled={busy} onClick={()=>submit(c)}>
                {c.type==="move"?`Column ${c.c+1}, row ${c.r+1}`:c.type==="skill"?view.battle.units.find(u=>u.id===c.targetId)?.name??c.name:c.name}
              </button>)}
            </div></details></div>:null}
          <p role="status">{busy?"Confirming turn…":lastEvent>=0?battleEvent(view,lastEvent,true):"Outnumber rivals in the zone at round end to score."}</p>
        </div>:null}
        {!terminal||replay?<details className="t-arena-intel"><summary>Squads & combat log</summary>
        <div className="t-arena-hp-rack" aria-label="Squad health">
          {(["ally","enemy"] as const).map(team=><section key={team} data-side={team} aria-label={team==="ally"?"Your squad health":"Opponent squad health"}>
            <strong>{team==="ally"?"YOUR SQUAD":"OPPONENT"}</strong><ul>
            {view.battle.units.filter(u=>u.team===team).map(u=><li key={u.id}><span>{arenaName(u.name)}</span>
              <b aria-label={`${u.hp} of ${u.maxHp} HP`}>{u.hp}/{u.maxHp}</b></li>)}
            </ul></section>)}
        </div>
          <ol className="t-arena-log">{view.log.map((_,i)=>i).slice(-8).reverse().map(i=><li key={i}>{battleEvent(view,i)}</li>)}</ol>
        </details>:null}
      </section>
      {terminal&&!replay?<section className="t-panel t-arena-result" aria-label="Duel result" data-outcome={terminal.outcome}>
        <div className="t-arena-result-heading">
          {finish?<span aria-hidden="true" data-arena-finish="confirmed" style={{
              width:"clamp(42px,18vw,90px)",aspectRatio:"1",flex:"0 0 auto",display:"grid",placeItems:"center",
              position:"relative",isolation:"isolate",overflow:"hidden",borderRadius:8,
              border:"1px solid #bfab994c",background:"radial-gradient(ellipse at 50% 80%,#a8784f2e,transparent 70%),#0d1520",
              pointerEvents:"none"
            }}><i style={{position:"absolute",left:"14%",right:"14%",bottom:"5%",height:"15%",borderRadius:"50%",
                background:"radial-gradient(ellipse,#000b 12%,#0000 72%)",zIndex:0}}/>
              <SkinnedActor skin={finish.skin} direction={finish.facing} pose="down" hybrid downStartMs={finish.downStartMs}
                style={{position:"absolute",left:"50%",bottom:"3%",width:"66%",height:"auto",zIndex:1,transform:"translateX(-50%)"}}/></span>
            :<img src={relayCrest} alt="" decoding="async"/>}
          <div><span className="t-arena-receipt-label">MATCH COMPLETE</span>
            <h2>{terminal.outcome==="victory"?"Victory":terminal.outcome==="defeat"?"Defeat":"Draw"}</h2></div>
        </div>
        <div className="t-arena-receipt-score" aria-label={`Relay score ${score}`}>
          <span data-team="ally"><small>Your squad</small><b>{view.score.ally}</b></span>
          <Flag aria-hidden/>
          <span data-team="enemy"><small>Opponent</small><b>{view.score.enemy}</b></span>
        </div>
        {terminal.reason==="relay"?<p className="t-arena-result-reason">{terminal.outcome==="victory"?"Your squad reached three Relay points first.":"Opponent reached three Relay points first."}</p>
          :terminal.reason==="time"?<p className="t-arena-result-reason">{terminal.outcome==="draw"?"Relay score tied at the round limit.":"The Relay score at the round limit decided the duel."}</p>
          :terminal.reason==="no-squads"?<p className="t-arena-result-reason">Neither squad could claim the relay.</p>
          :terminal.reason==="elimination"?<p className="t-arena-result-reason">{terminal.outcome==="victory"?"Opponent squad eliminated.":"Your squad was eliminated."}</p>:null}
        <p className="t-arena-receipt-footnote">Round {terminal.round} · No rewards</p>
        {match?.ranking?.change?<p className="t-arena-ranking-you" aria-label="Rating change">
          <strong>{match.ranking.change.delta>=0?"+":""}{match.ranking.change.delta} rating</strong>
          <span>{match.ranking.change.points} pts · #{match.ranking.change.position} when settled</span></p>:null}
        <div className="t-arena-row"><button className="t-btn" disabled={busy||!match} onClick={()=>{if(match)openReplay(match.id,match.revision);}}>Replay duel</button>
          {trainingAfterLoss?<button type="button" className="t-btn t-btn-primary" disabled={busy} onClick={reviewTraining}>Review training duel</button>:null}
          {state.enabled?<button className={trainingAfterLoss?"t-btn":"t-btn t-btn-primary"} disabled={busy} onClick={()=>{setShowMatch(false);setError("");}}>Choose another opponent</button>:null}</div>
        <details className="t-arena-intel"><summary>Round highlights</summary><ol>{view.log.map((_,i)=>i).slice(-8).reverse().map(i=><li key={i}>{battleEvent(view,i)}</li>)}</ol></details>
      </section>:null}
      </>}
    </div>
  </div>;
}
