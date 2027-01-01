import {stagesFor} from "../data/defenseChallenge";
import {DefenseSquadDock} from "./DefenseSquadDock";
import {TrainingCombatCue} from "./TrainingSkillPreview";
import {unitSkills} from "../combat/skills";
import {DEFENDERS,DEFENSE_MAP,DEFENSE_CELLS,legalPlacement,defenseCoverage,squadLaneCoverage} from "../combat/squadDefense";
import {rtThrustSkill} from "../combat/rtThrustPolicy";
import {rtLegalPlacement,rtDefenseCoverage,rtSquadLaneCoverage} from "../combat/realtimeDefense";
import { holdProgressMoveWarnings } from "./holdMoveDecision";
import {useCombatFxV3} from "./combatFxV3/useCombatFxV3";
import {tacticalHybridEnabled,useTacticalMotionPolicy,useTacticalHybridLens} from "./combatPresentation/TacticalHybrid";
import {InitiativeStrip} from "./combatFxV2/InitiativeStrip";
import {useTacticalFxV2,useTacticalFxV2Mode} from "./combatFxV2/useTacticalFxV2";
import {groundedTraversalFrames,hybridSkinScale} from "./combatPresentation/tacticalPose";
import {OriginHoldTransmission} from "./CampaignOrigin";
import {DEAD_AIR_DISPLAY,DEAD_AIR_ID} from "../host/campaignC11";
import {C11_LINES} from "../data/op03C11Narrative";
import {CampaignTransmission} from "./CampaignTransmission";
import {COLD_ID,COLD_APPROACH_DISPLAY} from "../host/campaignC1";
import {CounterstrikeSignal} from "./Counterstrike";
import { CommanderPortrait } from "./PlayerIdentity";
import { tacticalBattleAppearance, tacticalAppearanceName, NEUTRAL_IDENTITY_ART } from "../host/identityArt";
import { battleObjectiveUnitId, battleUnitLabel, deriveBattlePresentation, cellTouchStyle, type UnitOwnership } from "./battlePresentation";
import { jammerRoute, missionHud, recoverSignalOpen } from "../combat/missionRules";
import { getMissionDef, missionBattlefield } from "../data/operations";
import { LastHowlHud } from "./LastHowl";
import { relayPressureMission } from "../data/relayPressure";
import { signalTrialRevision } from "../data/signalTrials";
import { resolveCurrentEncounter } from "../data/onboarding";
import { foundationBattleGuidance } from "./playerGuidance";
import { Fragment, Profiler, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Axe, ChevronDown, ChevronsRight, Crosshair, HeartPulse, Radio, LogOut, PawPrint, Shield, Slash, Swords, Target, UserRound, Volume2, VolumeX } from "lucide-react";
import { useBattleStore, moveCellsNow, skillFailureGuidance } from "../store/battleStore";
import { fieldPercent, fieldPercentForGrid, cellKey, chebyshev } from "../combat/movement";
import { availableSkills } from "../combat/skills";
import { resolveSkillTargets, skillGeometryCells, inSkillRange, skillNeedsTargetPick } from "../combat/targeting";
import { getSkill } from "../data/skills";
import { getActionPresentation, RECOVER_PRESENTATION, type ActionArchetype } from "./actionPresentation";
import { affinityFor, combatIdentityLabel, combatTier, skillRankLabel } from "./combatIdentity";
import { ConfirmedSkillFx } from "./ConfirmedSkillFx";
import { ConfirmedBeatFx } from "./combatPresentation/ConfirmedBeatFx";
import { warmHowlPressure } from "./howlPressure";
import { FX_ROOT, LIVING_FX_ROOT, premiumLivingAtlas, directionalLivingAtlas, livingAtlasRoster, queueLivingAtlasWarm, mayLoadLivingAtlas, combatFxVisualClasses, combatFxTravelKind, combatFxContactMs, livingImpactAtlases } from "./combatFxAtlas";
import { tacticalEmblemFor } from "./tacticalEmblems";
import { tacticalActionImageForSkill, tacticalActionImageForCommand } from "./tacticalActionIcons";
import { canRecover } from "../combat/battle";
import { effectiveAtk, effectiveDef, effectiveSpd, STATUS_SHORT } from "../combat/effects";
import { FALLBACK_SPRITE, OPERATION } from "../data/units";
import { houndAttackPose, houndView } from "./houndDirectional";
import { unitVisualStyle, unitPresence, enemyCaptionNudge, raisedEnemyCaptions, meleeContactPosition, UNIT_VISUAL } from "./unitVisual";
import { deadRelayArt } from "./deadRelayArt";
import { MotionActor, preloadAttackSheets, preloadHoundStrikeSheets, confirmedHoundStrikeSheet } from "./MotionActor";
import { ConfirmedHitAccent, deadAirFeelEnabled } from "./combatPresentation/DeadAirFeel";
import { HoundKeyPoseLayer, useHoundKeyPose } from "./combatPresentation/HoundKeyPose";
import { SkinnedActor, isPlayerVisualSlot, useBattleSkinArt, useUnifiedHoundArt, tacticalAllyAtlas, lateralAllyFacing, useAllyFactoryAtlas, type BattleSkin } from "./combatPresentation/SkinnedActor";
import { RC4Atlas, useRC4CombatPresentation } from "./combatPresentation/RC4Atlas";
import { resetCombatPresentation,readCombatPresentation,subscribeCombatPresentation,preloadCombatPresentationAssets } from "./combatPresentation/observer";
import { traversalFacing, type ConfirmedTraversal } from "./combatPresentation/motion";
import { rc4GroundOrigin, rc4GroundTransform } from "./combatPresentation/atlas";
import type { PlayerIdentity } from "../host/identity";
import { isMuted, setMuted as persistMute, unlockAudio, sfx } from "../audio";
import type { CombatUnit, StatusType } from "../combat/types";
import { GRID_COLS, GRID_ROWS, BATTLEFIELD_VNEXT_PREVIEW } from "../combat/types";
import { missionLiveProgress, objectiveDirective, recoverGuidance } from "./missionPurpose";
import { fieldWindow } from "../data/livingBattlefield";
import { confirmedRunCombatPower } from "./runCombatPower";
import { skillEffectView } from "./skillEffectView";
import { breaksNoHealGoal, noHealDecision, NO_HEAL_CONSEQUENCE } from "./noHealDecision";
import { supportCooldownExtra } from "../combat/missionRules";
import { courierExitDecision } from "./courierExitDecision";

const PRESENTATION = {
  battlefield: "/images/tactical_ops/presentation/tactical_ops_battlefield_backdrop.png",
  signalRecovery: "/images/tactical_ops/presentation/tactical_ops_signal_recovery_marker.png",
  reinforcementWarning: "/images/tactical_ops/presentation/tactical_ops_reinforcement_warning.png",
} as const;

const MANUAL_PREVIEW_IDS=new Set([
  "alpha-frostfang-sweep-training-v1","cnc-frostlock-training-v1",
  "alpha-frostfang-sweep-v1","cnc-frostlock-v1",
  "shadow-sanctuary-pulse-training-v1","pet-fracture-cascade-training-v1",
  "shadow-sanctuary-pulse-v1","pet-fracture-cascade-v1",
  "cnc-piercing-advance-v1","cnc-piercing-advance-training-v1","shadow-spirit-link-v1","shadow-spirit-link-training-v1",
]);
type Facing = "front" | "back" | "left" | "right";
type FacingCell = { c: number; r: number };
type RealTimeGrid = { cols:number; rows:number };
function realtimeFieldPercent(c:number,r:number,grid:RealTimeGrid){
  // A larger board needs the available width for precise taps. Keep top and
  // bottom overhead padding for the existing sprites, HUD and action cues.
  const p=fieldPercentForGrid(c,r,grid.cols,grid.rows);
  return {x:5+(p.x-12)*90/76,y:20+(p.y-24)*65/58};
}
function realtimeTouchStyle(grid:RealTimeGrid){
  // Nearly full tile, never overlap neighbouring legal positions.
  return {"--cell-touch-w":`${90/Math.max(1,grid.cols-1)*.94}cqw`,"--cell-touch-h":`${65/Math.max(1,grid.rows-1)*.94}cqh`};
}
function defenseTime(ms:number){
  const sec=Math.floor(ms/1000);return `${Math.floor(sec/60)}:${String(sec%60).padStart(2,"0")}`;
}
function facingToward(from: FacingCell, to: FacingCell, fallback: Facing): Facing {
  const dx = to.c - from.c, dy = to.r - from.r;
  if (!dx && !dy) return fallback;
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "front" : "back");
}

function nearestOpponent(unit: CombatUnit, units: readonly CombatUnit[]): CombatUnit | undefined {
  let nearest: CombatUnit | undefined;
  let distance = Infinity;
  for (const opponent of units) {
    if (opponent.team === unit.team || opponent.defeated || opponent.hp <= 0) continue;
    const next = chebyshev(unit, opponent);
    if (next < distance || (next === distance && nearest && opponent.id < nearest.id)) {
      nearest = opponent;
      distance = next;
    }
  }
  return nearest;
}
const alphaView = (facing: Facing) => `/images/tactical_ops/alpha_directional/${facing}.png`;

function allowDirectional(unit: CombatUnit, identity: PlayerIdentity): boolean {
  return unit.team === "ally" && unit.role === "alpha" && unit.sprite === FALLBACK_SPRITE &&
    !identity.skinKey?.trim() && !identity.skinUrl?.trim() &&
    identity.source !== "skin" && identity.source !== "character-image";
}
function readHostLevel(): number | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as Record<string, unknown>;
  const profile = (w.__PROFILE__ || w.PROFILE || w.profileState || w.lastProfile || {}) as Record<string, unknown>;
  const raw = profile.level ?? profile.lv ?? profile.hero_level ?? profile.heroLevel;
  const n = typeof raw === "number" ? raw : Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

function isBuff(t: StatusType): boolean {
  return t === "ATK_UP" || t === "DEF_UP" || t === "SPD_UP" || t === "GUARD" || t === "PACK_GUARDIAN";
}

function roleClass(unit: CombatUnit): string {
  if (unit.role === "leader") return "leader";
  if (unit.role === "hostile") return "hound";
  if (unit.role === "alpha") return "alpha";
  if (unit.role === "ranged" || unit.role === "skirmisher") return "skirmisher";
  if (unit.role === "support") return "support";
  return "";
}

function OwnershipGlyph({ kind }: { kind: UnitOwnership }) {
  const Icon = kind === "hero" ? UserRound : kind === "companion" ? PawPrint : kind === "ally" ? Shield : Swords;
  return <Icon className="t-ownership-glyph" data-ownership={kind} aria-hidden="true" focusable="false" />;
}

function ActIcon({ archetype }: { archetype?: ActionArchetype }) {
  const props = { className: "t-act-svg", "aria-hidden": true as const };
  if (archetype === "strike") return <Slash {...props} />;
  if (archetype === "heavy") return <Axe {...props} />;
  if (archetype === "control") return <Crosshair {...props} />;
  if (archetype === "heal") return <HeartPulse {...props} />;
  if (archetype === "support") return <Shield {...props} />;
  if (archetype === "objective") return <Target {...props} />;
  return <Swords {...props} />;
}

/** Cosmetic P2 art. Keep Lucide fallback if a static PNG fails to load. */
function ActionArt({ src, archetype, fallback }: { src: string | null; archetype?: ActionArchetype; fallback?: "skip" }) {
  const fallbackArt = fallback === "skip"
    ? <ChevronsRight className="t-act-svg" aria-hidden="true" />
    : <ActIcon archetype={archetype} />;
  if (!src) return fallbackArt;
  return (
    <span className="t-act-art" key={src} aria-hidden="true">
      <img
        className="t-act-image"
        src={src}
        alt=""
        draggable={false}
        decoding="async"
        onError={(event) => event.currentTarget.parentElement?.classList.add("has-icon-error")}
      />
      <span className="t-act-fallback">{fallbackArt}</span>
    </span>
  );
}

function formatMod(label: string, effective: number, base: number): string {
  const delta = effective - base;
  if (delta === 0) return `${label} ${effective}`;
  return `${label} ${delta > 0 ? "+" : ""}${delta}`;
}

function Ring({ selected, guarding }: { selected: boolean; guarding: boolean }) {
  return (
    <svg className="t-ring" viewBox="0 0 100 36" aria-hidden="true">
      <ellipse
        cx="50"
        cy="22"
        rx={selected ? 40 : 34}
        ry={selected ? 12 : 10}
        fill="none"
        stroke="currentColor"
        strokeWidth={selected ? 1.8 : 1.2}
        opacity={selected ? 0.95 : 0.55}
      />
      <ellipse
        cx="50"
        cy="22"
        rx={selected ? 32 : 26}
        ry={selected ? 9 : 7}
        fill="none"
        stroke="currentColor"
        strokeWidth="0.7"
        opacity="0.4"
        strokeDasharray="2 3"
      />
      {guarding ? (
        <ellipse cx="50" cy="22" rx="44" ry="13.5" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.85" />
      ) : null}
    </svg>
  );
}

export function Token({
  unit,
  selected,
  validTarget,
  targeting,
  attacking,
  inspecting,
  signalCarrier,
  interceptTarget = false,
  siegeRunner=false,
  missionTarget = false,
  arriving = false,
  hitReacting = false,
  threatened = false,
  travelGhost = false,
  shownHp,
  facingTarget,
  idleTarget,
  hitFrom,
  attackPose,
  attackPoseMirrored = false,
  rc4Reaction,
  battleSkin = null,
  playerBodyFallback,
  unifiedHound = false,
  houndAttack = undefined,
  confirmedPulse = false,
  impactKey,
  traversal,
  confirmedCast, presence=0, relit=false, hybrid=false, breathe=false, raisedCaption=false, captionNudge,
  allyFactory=false, allyMendBeat, allyMendTarget, allyHitStable=true,
  arena, realtimeGrid, realtimePosition, realtimePaused=false, onTargetAnchor, focusTargetAvailable, focusTargetSelected,
}: {
  unit: CombatUnit;
  selected: boolean;
  validTarget: boolean;
  targeting: boolean;
  attacking: boolean;
  inspecting: boolean;
  signalCarrier: boolean;
  interceptTarget?: boolean;
  siegeRunner?: boolean;
  missionTarget?: boolean;
  arriving?: boolean;
  hitReacting?: boolean;
  threatened?: boolean;
  travelGhost?: boolean;
  shownHp?: number;
  facingTarget?: FacingCell;
  idleTarget?: FacingCell;
  hitFrom?: FacingCell;
  attackPose?: string | null;
  attackPoseMirrored?: boolean;
  rc4Reaction?: NonNullable<ReturnType<typeof useRC4CombatPresentation>> | null;
  battleSkin?: BattleSkin | null;
  playerBodyFallback?:string[];
  unifiedHound?: boolean;
  houndAttack?: "melee" | "heavy" | "ranged" | "jam";
  confirmedPulse?: boolean;
  impactKey?: number;
  traversal?: ConfirmedTraversal;
  confirmedCast?: string;
  presence?: number;
  relit?: boolean;
  hybrid?:boolean;
  breathe?:boolean;
  allyFactory?:boolean;
  allyHitStable?:boolean;
  allyMendBeat?:"windup"|"contact";
  allyMendTarget?:FacingCell;
  raisedCaption?:boolean;
  captionNudge?:"left"|"right";
  arena?: {cols:number;rows:number;onTap?:()=>void;busy:boolean;compact:boolean;stacked:boolean;strike:boolean;windup:boolean;motion?:string;contactPose?:"strike"|"rend"};
  realtimeGrid?:RealTimeGrid;
  realtimePosition?:FacingCell;
  realtimePaused?:boolean;
  focusTargetAvailable?:boolean;focusTargetSelected?:boolean;
  onTargetAnchor?:(id:string)=>void;
}) {
  const tokenRef=useRef<HTMLDivElement>(null);
  const pos = realtimeGrid ? realtimeFieldPercent(realtimePosition?.c??unit.c,realtimePosition?.r??unit.r,realtimeGrid) : arena ? fieldPercentForGrid(unit.c,unit.r,arena.cols,arena.rows) : fieldPercent(unit.c, unit.r);
  const hp = shownHp ?? unit.hp;
  const affiliation = battleUnitLabel(unit, missionTarget);
  const inspectUnit = useBattleStore((s) => s.inspectUnit);
  const selectTarget = useBattleStore((s) => s.selectTarget);
  const busy = useBattleStore((s) => s.busy);
  const identity = useBattleStore((s) => s.squadDefense?.personal?.identity??s.identity);
  const directionalAlpha = !arena && !playerBodyFallback && allowDirectional(unit, identity);
  const directionalHound = !!houndView(unit, "front");
  const [artFailed, setArtFailed] = useState(false);
  const [boardArtError,setBoardArtError]=useState<string>();
  const [keyPoseFailed, setKeyPoseFailed] = useState(false);
  const keyPoseKind = unifiedHound && directionalHound && !keyPoseFailed
    ? unit.archetype === "DISRUPTOR" ? "disruptor-pulse" : unit.archetype === "COURIER" ? "courier-sprint" : null
    : null;
  const keyPoseUrl = useHoundKeyPose(keyPoseKind, relit);
  const [moving, setMoving] = useState(false);
  const fieldLabel = siegeRunner ? "RUNNER" : interceptTarget ? "COURIER" : signalCarrier ? "TRACE TARGET" : unit.role === "leader" ? "COMMANDER" : unit.archetype;
  const className = [
    "t-token",
    unit.team,
    roleClass(unit),
    unit.id.startsWith("pet:") || (arena && unit.role==="companion") ? "pet-actor" : "",
    arriving ? "is-arriving" : "",
    moving ? "is-moving" : "",
    battleSkin ? "has-battle-skin" : "",
    directionalAlpha && !artFailed ? "directional-alpha" : "",
    directionalHound && !artFailed ? "directional-hound" : "",
    unit.defeated && hp<=0 ? "defeated" : "",
    unit.hasActed ? "acted" : "",
    selected ? "selected active" : "",
    threatened && !unit.defeated ? "is-confirmed-threat-target" : "",
    inspecting ? "inspect" : "",
    targeting && !validTarget && !selected ? "subdued" : "",
    targeting && validTarget ? "targetable" : "",
    attacking ? "attacking" : "",
    hitReacting ? "hit-reacting" : "",
    travelGhost ? "travel-ghost" : "",
    signalCarrier ? "trace-carrier" : "",
    unit.role === "leader" ? "boss-target" : "",
    `depth-${Math.max(0, Math.min(4, Math.floor(unit.r * 4 / ((realtimeGrid?.rows ?? arena?.rows ?? GRID_ROWS) - 1))))}`,
    unit.c <= 1 ? "edge-left" : "",
    unit.c >= (realtimeGrid?.cols ?? arena?.cols ?? GRID_COLS) - 2 ? "edge-right" : "",
  ]
    .filter(Boolean)
    .join(" ");
  const previousCell = useRef({ c: unit.c, r: unit.r });
  const [moveFacing, setMoveFacing] = useState<Facing>();
  const [lastFacing, setLastFacing] = useState<Facing>("front");
  // The support/CNC art is a single authored view. Mirror only its known
  // orientation; don't pretend these static textures provide new angles.
  const staticFacing = !arena&&!battleSkin&&!artFailed&&
    (unit.sprite==="/images/tactical_ops/cnc_map_unit.webp"||unit.sprite==="/images/tactical_ops/ally03.png");
  const directional = (battleSkin || directionalAlpha || directionalHound || staticFacing) && !artFailed;
  useLayoutEffect(() => {
    const previous = previousCell.current;
    const current = { c: unit.c, r: unit.r };
    previousCell.current = current;
    if (previous.c === current.c && previous.r === current.r) {
      if (!directional) setMoveFacing(undefined);
      return;
    }
    // Only animate displacement already accepted by the engine. The token's
    // legal tile and separate touch target remain owned by the battle state.
    setMoving(true);
    if (directional) setMoveFacing(facingToward(previous, current, "front"));
    const timer = window.setTimeout(() => {
      setMoving(false);
      setMoveFacing(undefined);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [directional, unit.c, unit.r]);
  const [pathFacing,setPathFacing]=useState<Facing>();
  const playedTraversal=useRef<ConfirmedTraversal | undefined>(undefined);
  useLayoutEffect(() => {
    setPathFacing(undefined);
    const token=tokenRef.current;
    if(!traversal||playedTraversal.current===traversal||!token||traversal.to.c!==unit.c||traversal.to.r!==unit.r||unit.defeated||attacking)return;
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    if(media.matches)return;
    const field=token.offsetParent;
    if(!(field instanceof HTMLElement)||!field.clientWidth||!field.clientHeight)return;
    const origin=fieldPercentForGrid(unit.c,unit.r,traversal.columns,traversal.rows);
    const frames=traversal.path.map((cell,i)=>{
      const step=fieldPercentForGrid(cell.c,cell.r,traversal.columns,traversal.rows);
      const x=(step.x-origin.x)*field.clientWidth/100, y=(step.y-origin.y)*field.clientHeight/100;
      return {translate:x+"px "+y+"px",offset:i/(traversal.path.length-1)};
    });
    const transition=token.style.transition;
    token.style.transition="opacity .28s, filter .2s";
    let animation:Animation;
    try{animation=token.animate(hybrid?groundedTraversalFrames(frames):frames,{duration:traversal.durationMs,easing:"linear",fill:"none"});}
    catch{token.style.transition=transition;return;}
    playedTraversal.current=traversal;
    token.dataset.motionPath=traversal.path.map(p=>p.c+","+p.r).join(";");
    const facing=traversal.path.slice(1).map((step,i)=>traversalFacing(traversal.path[i],step));
    setPathFacing(facing[0]);
    const timers=facing.slice(1).map((dir,i)=>window.setTimeout(()=>setPathFacing(dir),traversal.durationMs*(i+1)/facing.length));
    const restore=()=>{
      delete token.dataset.motionPath;
      token.style.transition=transition;
      timers.forEach(window.clearTimeout);
    };
    const finishStride=()=>{
      restore();setPathFacing(undefined);
      if(hybrid){setMoving(false);setMoveFacing(undefined);}
    };
    const snap=()=>{animation.cancel();finishStride();};
    animation.onfinish=finishStride;
    media.addEventListener?.("change",snap);
    window.addEventListener("resize",snap);
    window.addEventListener("pagehide",snap);
    return ()=>{
      restore();animation.cancel();
      media.removeEventListener?.("change",snap);
      window.removeEventListener("resize",snap);
      window.removeEventListener("pagehide",snap);
    };
  }, [traversal,unit.c,unit.r,unit.defeated,attacking,hybrid]);
  const lookAt = facingTarget ?? ((battleSkin || (unifiedHound && directionalHound)) && hitReacting ? hitFrom : undefined) ?? idleTarget;
  const facing = pathFacing ?? moveFacing ?? (lookAt ? facingToward(unit, lookAt, lastFacing) : lastFacing);
  useLayoutEffect(() => {
    if (directional) setLastFacing(facing);
  }, [directional, facing]);
  const staticBody=playerBodyFallback?.[0];
  const staticPrefix=staticBody?"identity:"+staticBody+"|":"";
  const staticIndex=staticPrefix&&boardArtError?.startsWith(staticPrefix)?Number(boardArtError.slice(staticPrefix.length)):0;
  const staticAsset=playerBodyFallback?.[staticIndex];
  const staticUnavailable=!!staticBody&&!staticAsset;
  const baseSrc = staticBody ? (staticAsset||NEUTRAL_IDENTITY_ART) : !artFailed && directionalAlpha ? alphaView(facing)
    : !artFailed && directionalHound ? houndView(unit, facing, unifiedHound)!
    : attacking && unit.attackSprite ? unit.attackSprite : unit.sprite;
  const src = attackPose || baseSrc;
  const artSrc = deadRelayArt(src, relit);
  const useRoleFallback=!!arena||!!staticBody||unit.role==="companion"||unit.team==="enemy";
  const missingBody=useRoleFallback&&(!src||staticUnavailable||!staticBody&&boardArtError===src);
  const FallbackGlyph=unit.role==="companion"?PawPrint:arena?Shield:
    unit.archetype==="MARKSMAN"?Crosshair:unit.archetype==="COURIER"?ChevronsRight:
      unit.archetype==="DISRUPTOR"?Slash:Shield;
  const visualPose = hitReacting ? (unit.defeated && hp <= 0 ? "down" : "hit")
    : pathFacing || moving ? "stride" : selected || attacking ? "ready" : "idle";
  const houndPose = unifiedHound && directionalHound && !artFailed
    ? (hitReacting ? visualPose : houndAttack === "jam" ? "jam" : houndAttack === "ranged" ? (attackPose ? "fire" : "aim") : visualPose) : undefined;
  const showKeyPose = keyPoseUrl && !artFailed && !unit.defeated && !hitReacting && !travelGhost && !rc4Reaction?.target &&
    (facing === "left" || facing === "right") && (keyPoseKind === "disruptor-pulse"
      ? confirmedPulse : keyPoseKind === "courier-sprint" && pathFacing === facing);
  const liveAura = !arena&&!unit.defeated&&hp>0
    ? unit.statuses.some(st=>st.type==="DEF_UP"||st.type==="GUARD")?"ward"
      : unit.statuses.some(st=>st.type==="ATK_UP"||st.type==="SPD_UP")?"rally"
      : undefined : undefined;
  const recoilX = hitFrom ? Math.sign(unit.c - hitFrom.c) * 7 : 0;
  const recoilY = hitFrom ? Math.sign(unit.r - hitFrom.r) * 5 : 0;
  const allyAtlasKey=allyFactory?tacticalAllyAtlas(unit):undefined;
  const quietAlly=!busy&&!arena?.busy&&!attacking&&!hitReacting&&!allyMendBeat;
  const allyAtlas=useAllyFactoryAtlas(allyAtlasKey,quietAlly);
  const shadowLeft=useAllyFactoryAtlas(allyAtlasKey==="shadow"?"shadowLeft":undefined,quietAlly);
  const cncLeft=useAllyFactoryAtlas(allyAtlasKey==="cnc"?"cncLeftHit":undefined,quietAlly);
  const shadowBack=useAllyFactoryAtlas(allyAtlasKey==="shadow"?"shadowBack":undefined,quietAlly);
  const cueCell=allyAtlas?.key==="cnc"?hitFrom:allyMendTarget;
  const lateralFacing=lateralAllyFacing(unit,cueCell);
  const rear=allyAtlas?.key==="shadow"&&cueCell?.c===unit.c&&cueCell.r<unit.r;
  const factoryFacing=lateralFacing??(rear&&shadowBack?"back":undefined);
  const factoryPose=!travelGhost&&!missingBody&&!unit.defeated&&!rc4Reaction?.target&&factoryFacing
    ? allyAtlas?.key==="cnc"&&allyHitStable&&hitReacting&&hp>0?"hit"
      : allyAtlas?.key==="shadow"&&allyMendBeat&&!hitReacting?"rend":undefined
    : undefined;
  const authoredAlly=factoryPose==="rend"
    ? factoryFacing==="left"?shadowLeft:factoryFacing==="back"?shadowBack:null
    : factoryPose==="hit"
      ? factoryFacing==="left"?cncLeft:null
      : null;

  return (
    <>
    <div
      ref={tokenRef}
      data-living-role={!arena?unit.role:undefined}
      data-visual-unit={!arena?unit.id:undefined}
      data-ah-v3-default-alpha={!arena&&unit.id==="alpha"&&
        (directionalAlpha || battleSkin?.key==="default") ? "true" : undefined}
      data-living-look={staticFacing?facing:undefined}
      data-living-cast={!arena?confirmedCast:undefined}
      data-living-aura={liveAura}
      data-pack-guardian-ready={!unit.defeated&&unit.statuses.some(st=>st.type==="PACK_GUARDIAN")||undefined}
      data-stack={arena?.stacked||undefined}
      data-strike={arena?.strike||undefined}
      data-compact={arena?.compact||undefined}
      data-mirror={arena && (arena.motion ? (lookAt?.c??unit.c)>unit.c :
        (src==="/images/tactical_ops/cnc_map_unit.webp"||src==="/images/tactical_ops/ally03.png") && (lookAt?.c??unit.c)<unit.c) || undefined}
      className={className}
      style={{ left: `${pos.x}%`, top: `${pos.y}%`, ...unitVisualStyle(unit, battleSkin ? 1.23 : 1, presence), zIndex: realtimeGrid ? 5 + Math.floor(unit.r * 9 / Math.max(1,realtimeGrid.rows-1)) + (selected ? 2 : 0) : 4 + unit.r * 4 + (selected ? 2 : captionNudge ? 1 : 0),
        ...(realtimeGrid?{width:`min(${90/Math.max(1,realtimeGrid.cols-1)*1.05}cqw, 44px, ${65/Math.max(1,realtimeGrid.rows-1)*1.10}cqh)`,minWidth:0,transition:realtimePaused || (typeof matchMedia!=="undefined"&&matchMedia("(prefers-reduced-motion: reduce)").matches)?"none":"left 120ms linear, top 120ms linear, opacity .20s"}:{}),
        ...(arena?{"--dir":Math.sign((lookAt?.c??unit.c)-unit.c),"--rise":Math.sign((lookAt?.r??unit.r)-unit.r)}:{}), "--motion-recoil-x": `${recoilX}px`, "--motion-recoil-y": `${recoilY}px` } as CSSProperties}
    >
      {arena?.motion && <span className="t-duel-sheet" aria-hidden><img key={arena.motion} src={arena.motion} alt=""
        onLoad={e=>e.currentTarget.dataset.ready="true"} /></span>}
      {liveAura?<i aria-hidden="true" className="t-living-status-ground"/>:null}
      {!unit.defeated&&unit.statuses.some(st=>st.type==="PACK_GUARDIAN")?<span title="Pack Guardian · next hit protected" aria-label="Pack Guardian ready" style={{position:"absolute",right:0,top:0,zIndex:2,background:"#172736",border:"1px solid #e6c98b",borderRadius:3,padding:1,color:"#f3db9b",lineHeight:1,pointerEvents:"none"}}><Shield size={12}/></span>:null}
      {relit && !travelGhost && !unit.defeated ? <i className="t-relay-cast-shadow" aria-hidden="true" /> : null}
      <Ring selected={selected} guarding={unit.statuses.some((s) => s.type === "GUARD") && !unit.defeated} />
      {/* A travel ghost or confirmed reaction does not have a stable place for
          the floating label. Keep the existing ring and Acting Unit HUD. */}
      {selected && !unit.defeated && (arena || hp > 0 && !travelGhost && !hitReacting)
        ? <span className="t-p2-active-marker" aria-hidden="true">{!arena && <OwnershipGlyph kind={affiliation.kind} />}ACTIVE</span> : null}
      {!arena && !selected && !unit.defeated && hp > 0 && !travelGhost && !hitReacting
        ? <span className="t-field-ownership" data-goal={missionTarget || undefined} aria-hidden="true"><OwnershipGlyph kind={affiliation.kind} /></span> : null}
      {threatened && !unit.defeated ? <span className="t-p2-threat-marker" aria-hidden="true">!</span> : null}
      {targeting && validTarget && !unit.defeated ? (
        <span className={`t-target-reticle ${unit.team}`} aria-hidden="true">
          <i /><i /><i /><i />
        </span>
      ) : null}
      {fieldLabel && !unit.defeated ? <span className={`t-enemy-archetype t-archetype-${fieldLabel.toLowerCase().replaceAll(" ", "-")}`} data-raised={raisedCaption||undefined} data-caption-nudge={captionNudge}>{fieldLabel}</span> : null}
      {directionalAlpha && !artFailed ? <span className="t-alpha-ground-shadow" aria-hidden="true" /> : null}
      {showKeyPose && keyPoseKind && (facing==="left"||facing==="right") ?
        <HoundKeyPoseLayer src={keyPoseUrl} kind={keyPoseKind} facing={facing} onError={()=>setKeyPoseFailed(true)} /> : null}
      {battleSkin ? <SkinnedActor skin={battleSkin} direction={facing}
          hybrid={hybrid} breathe={breathe&&!travelGhost&&!attacking&&!targeting&&!unit.defeated}
          grounded={!!arena}
          reactionX={hybrid&&hitReacting?Math.sign(recoilX):0} reactionY={hybrid&&hitReacting?Math.sign(recoilY):0}
          attackX={hybrid&&arena?.contactPose&&facingTarget?Math.sign(facingTarget.c-unit.c):0}
          strideMs={pathFacing?traversal?.durationMs:undefined} strides={pathFacing?(traversal?.path.length??1)-1:1}
          style={hybrid?{"--hybrid-skin-scale":hybridSkinScale(presence,!!arena)} as CSSProperties:undefined}
          key={hitReacting ? impactKey : "base"} beat={arena?.contactPose?(arena.windup?"windup":"contact"):undefined}
          pose={hitReacting?visualPose:arena?.contactPose??visualPose} />
        : missingBody?<span className={arena?"t-arena-role-glyph":"t-board-role-fallback"} aria-hidden><FallbackGlyph/></span>
        : <img key={houndPose && hitReacting ? impactKey : "legacy"} data-unit-pose={houndPose}
          data-hound={houndPose ? unit.archetype : undefined} data-facing={houndPose ? facing : undefined}
          data-static-skin-fallback={staticBody?true:undefined} className={`body${showKeyPose ? " t-hound-key-base" : ""}${attackPose ? " t-enemy-ranged-pose" : ""}${attackPoseMirrored ? " is-mirrored" : ""}`} src={artSrc} alt="" draggable={false} style={rc4Reaction?.target || factoryPose ? {visibility:"hidden"} : undefined} onError={e => {
        if(staticBody){setBoardArtError(staticPrefix+String(staticIndex+1));return;}
        if (artSrc !== src && e.currentTarget.getAttribute("src") === artSrc) {
          e.currentTarget.src = src;
          return;
        }
        if (attackPose) {
          if (e.currentTarget.getAttribute("src") === baseSrc) {
            setArtFailed(true);
            e.currentTarget.src = unit.sprite;
          }
          else {
            e.currentTarget.classList.remove("t-enemy-ranged-pose", "is-mirrored");
            e.currentTarget.src = baseSrc;
          }
        } else if (!artFailed && (directionalAlpha || directionalHound)) setArtFailed(true);
        else if (useRoleFallback) setBoardArtError(src);
      }} />}
      {factoryPose&&allyAtlas?<SkinnedActor key={factoryPose==="hit"?impactKey:"ally-mend"}
          skin={authoredAlly??allyAtlas} direction={authoredAlly&&factoryFacing?factoryFacing:"front"} pose={factoryPose}
          beat={factoryPose==="rend"?allyMendBeat:undefined}
          style={{position:"absolute",left:"50%",bottom:"-1.6%",height:"103%",width:"auto",
            transform:`translateX(-50%) scaleX(${factoryFacing==="left"&&!authoredAlly?-1:1})`,animation:"none"}} />:null}
      {rc4Reaction?.target ? <RC4Atlas active={rc4Reaction} clip={rc4Reaction.target} direction={rc4Reaction.targetFacing}
        style={{position:"absolute",left:"50%",top:"100%",transform:rc4GroundTransform,width:"165%"}} /> : null}
      {hp<=0 ? null : (
        <div className="t-plate" style={realtimeGrid&& !selected ?{minWidth:0,maxWidth:"none",width:"130%",padding:"1px",pointerEvents:"none"}:undefined}>
          <div className="t-plate-name">
            <span>{unit.name}</span>
          </div>
          <div className="t-hp">
            <div className="t-hp-bar">
              <i style={{ width: `${(hp / unit.maxHp) * 100}%` }} />
            </div>
            <span className="t-hp-num" style={realtimeGrid&&!selected?{display:"none"}:undefined}>
              {hp}/{unit.maxHp}
            </span>
          </div>
          {unit.statuses.length ? (
            <div className="t-chips">
              {unit.statuses.slice(0, 3).map((st) => (
                <span key={st.id} className={`t-chip ${isBuff(st.type) ? "buff" : "debuff"}`}>
                  {STATUS_SHORT[st.type]}
                </span>
              ))}
            </div>
          ) : null}
          {signalCarrier && !unit.defeated ? <div className="t-chips"><span className="t-chip buff">TRACE</span></div> : null}
        </div>
      )}
    </div>
      {/* Defeated units still render briefly for the death fade, but must not
          leave an invisible hitbox over a newly reachable movement cell. */}
      {!unit.defeated && unit.hp > 0 && (!arena || arena.onTap) && (!realtimeGrid || unit.team==="ally" || focusTargetAvailable) ? <button
        type="button"
        className={`t-hit t-unit-hit${targeting && validTarget ? " is-legal-target" : ""}`}
        disabled={arena?.busy ?? busy}
        data-unit-id={unit.id}
        data-defense-focus-target={focusTargetAvailable||undefined}
        aria-pressed={focusTargetAvailable?!!focusTargetSelected:undefined}
        style={{ left: `${pos.x}%`, top: `${pos.y}%`, ...(realtimeGrid?realtimeTouchStyle(realtimeGrid):cellTouchStyle(unit.r, arena?.cols ?? GRID_COLS, arena?.rows ?? GRID_ROWS)) } as CSSProperties}
        aria-label={`${focusTargetAvailable?"Focus on ":""}${unit.name}.${arena ? "" : ` ${affiliation.text}.${selected ? " Active unit." : ""}`} ${hp}/${unit.maxHp} HP${threatened ? ". Within a confirmed enemy attack area" : ""}${targeting && validTarget ? ". Legal target" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          unlockAudio();
          if(arena){arena.onTap?.();return;}
          if(focusTargetAvailable){useBattleStore.getState().setDefenseFocusTarget(focusTargetSelected?null:unit.id);return;}
          if (targeting) (onTargetAnchor??selectTarget)(unit.id);
          else inspectUnit(unit.id);
        }}
      >{focusTargetSelected?<span aria-hidden="true" style={{position:"absolute",inset:"0",border:"2px dashed #ffcc69",borderRadius:"50%",pointerEvents:"none",boxShadow:"0 0 4px #10161e"}}><span style={{position:"absolute",bottom:"100%",left:"50%",transform:"translateX(-50%)",whiteSpace:"nowrap",font:"800 9px system-ui",background:"#17202b",color:"#ffcc69",padding:"1px 3px"}}>FOCUS</span></span>:focusTargetAvailable?<span aria-hidden="true" style={{position:"absolute",right:1,top:1,width:5,height:5,boxSizing:"border-box",border:"1px solid #ffc76d",background:"#13232c",transform:"rotate(45deg)",pointerEvents:"none"}}/>:null}</button> : null}
    </>
  );
}

function HudPortrait({ unit, historical, identity }: { unit: CombatUnit; historical: boolean;identity?:PlayerIdentity }) {
  const [failed, setFailed] = useState(false);
  const image = unit.portrait || unit.sprite;
  if (unit.team==="ally"&&(unit.role==="alpha"||unit.defId==="alpha"||unit.id==="alpha")) return <CommanderPortrait className="t-status-portrait" fallbackUrl={image} historical={historical} identity={identity} />;
  return <span className="t-status-portrait" aria-hidden="true">
    {!failed && image ? <img key={image} src={image} alt="" onError={() => setFailed(true)} /> : null}
    <PawPrint className="t-status-portrait-fallback" />
  </span>;
}

function StatusStrip({historical,fieldModel=false}:{historical:boolean;fieldModel?:boolean}) {
  const inspectId = useBattleStore((s) => s.battle.inspectId);
  const objectiveUnitId = useBattleStore(s => battleObjectiveUnitId(s.battle));
  const activeId = useBattleStore((s) => s.battle.activeId);
  const units = useBattleStore((s) => s.battle.units);
  const displayHp = useBattleStore((s) => s.displayHp);
  const identity = useBattleStore((s) => s.squadDefense?.personal?.identity??s.identity);
  const personalIdentity=useBattleStore(s=>s.squadDefense?.personal?.identity);
  const practice=useBattleStore(s=>!!s.siegePractice||!!s.squadDefense);
  const realtimeSelected=useBattleStore(s=>s.squadDefense?.mode==="realtime"?s.squadDefense.selected:null);
  const equippedPet = useBattleStore((s) => s.progression?.equippedPet);
  const progression = useBattleStore((s) => s.progression);
  const currentRunKey = useBattleStore((s) => s.currentRunKey);
  const [expanded, setExpanded] = useState(false);
  const unit = units.find((u) => u.id === (realtimeSelected??activeId)) || units.find((u) => u.team === "ally" && !u.defeated);
  const inspected = units.find(u => u.id === inspectId);
  if (!unit) return null;
  const hp = displayHp[unit.id] ?? unit.hp;
  const affiliation = battleUnitLabel(unit, objectiveUnitId === unit.id);
  const inspectedText = inspected && inspected.id !== unit.id
    ? `${inspected.name} · ${battleUnitLabel(inspected, objectiveUnitId === inspected.id).text}` : null;
  const isAlpha = unit.role === "alpha" || unit.defId === "alpha" || unit.id === "alpha";
  const power = confirmedRunCombatPower(progression, currentRunKey);
  const acceptedStats = isAlpha ? power?.profile.alpha :
    power?.petDeployed && power.profile.pet && unit.id === `pet:${power.profile.pet.id}` ? power.profile.pet : null;
  const level = isAlpha && !historical && !practice ? readHostLevel() : null;
  const appearanceName=isAlpha?tacticalAppearanceName(identity,{current:!practice&&!historical,historical,loan:practice&&!personalIdentity}):"";
  const kit = practice&&!personalIdentity&&isAlpha?"STANDARD TRAINING KIT":isAlpha && !historical ? [level != null ? `Lv ${level}` : null, appearanceName || identity.skinName || identity.armorLabel || identity.weaponLabel].filter(Boolean).join(" · ") : "";
  const atk = effectiveAtk(unit);
  const defn = effectiveDef(unit);
  const primaryStatus = unit.statuses.find(status => !isBuff(status.type)) ?? unit.statuses[0];
  const statusNames = unit.statuses.map(status => STATUS_SHORT[status.type]).join(", ");
  const powerLabel = power?.source === "meaningful-power" ? "POWER V1 (TEST)" : "V3";
  const acceptedText = acceptedStats ? `SERVER-LOCKED ${powerLabel} · MAX HP ${acceptedStats.hp} · ATK ${acceptedStats.atk} · DEF ${acceptedStats.def} · SPD ${acceptedStats.spd} · ` : "";
  const fieldModelCopy=isAlpha&&fieldModel?" · Standard field model (equipped skin retained in portrait)":"";
  const detail = `${acceptedText}${inspected && inspected.id !== unit.id ? `${inspectedText} · ${displayHp[inspected.id] ?? inspected.hp}/${inspected.maxHp} HP · ` : ""}${statusNames ? `${statusNames} · ` : ""}LIVE ATK ${atk} · DEF ${defn} · SPD ${effectiveSpd(unit)} · MOV ${unit.move}${kit ? ` · ${kit}` : ""}${fieldModelCopy}`;
  return (
    <button type="button" title={expanded ? detail : undefined} className={`t-status t-hud-card ${expanded ? "is-expanded" : ""} ${unit.team}${isAlpha ? " is-alpha" : ""}`} onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} aria-label={`${activeId === unit.id ? "Acting unit" : "Squad"}: ${unit.name}. ${affiliation.text}. ${hp} of ${unit.maxHp} HP. ${!expanded && inspectedText ? `Inspecting: ${inspectedText}. ` : ""}${expanded ? detail + ". Tap to close details" : `${acceptedStats ? `Server-confirmed ${powerLabel} power. ` : ""}${statusNames ? statusNames + ". " : ""}Toggle combat details`}`}>
      <HudPortrait key={unit.id} unit={unit} historical={historical||(practice&&!personalIdentity)} identity={personalIdentity} />
      <div className="t-status-main">
        <small className="t-hud-v3-kicker">{isAlpha&&fieldModel?"FIELD MODEL":realtimeSelected?"DEFENDER":<>{activeId === unit.id ? "Active" : "Squad"} · {affiliation.short}</>}</small>
        <div className="t-status-head">
          <div className="t-status-name">{unit.name}</div>
          {objectiveUnitId === unit.id && <Target className="t-hud-objective-glyph" aria-label="Mission target" />}
          {acceptedStats ? <span className="t-run-power-chip" title={`Server-frozen ${powerLabel} for this accepted run`}>{powerLabel}</span> : null}
          {primaryStatus ? <span className={`t-chip t-status-effect ${isBuff(primaryStatus.type) ? "buff" : "debuff"}`}>{STATUS_SHORT[primaryStatus.type]}</span> : null}
          {isAlpha && !historical && !practice && equippedPet ? <span className="t-status-pet" title={equippedPet.name}><PawPrint className="t-ico" aria-hidden="true" /></span> : null}
        </div>
        {combatIdentityLabel(unit) ? <span className={`t-combat-identity t-identity-${affinityFor(unit)}`}>{tacticalEmblemFor(unit.defId, unit.growth?.discipline) ? <img className="t-combat-emblem" src={tacticalEmblemFor(unit.defId, unit.growth?.discipline)!} alt="" onError={e => { e.currentTarget.style.display = "none"; }} /> : null}{combatIdentityLabel(unit)}</span> : null}
        {kit ? <div className="t-status-kit">{kit}</div> : null}
        <div className="t-status-mods">
          <span>{formatMod("ATK", atk, unit.atk)}</span>
          <span>{formatMod("DEF", defn, unit.def)}</span>
        </div>
        <div className="t-hp">
          <div className="t-hp-bar">
            <i style={{ width: `${(hp / unit.maxHp) * 100}%` }} />
          </div>
          <span className="t-hp-num">
            {hp}/{unit.maxHp}
          </span>
        </div>
        {unit.statuses.length ? (
          <div className="t-chips">
            {unit.statuses.slice(0, 3).map((st) => (
              <span key={st.id} className={`t-chip ${isBuff(st.type) ? "buff" : "debuff"}`}>
                {STATUS_SHORT[st.type]}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <ChevronDown className="t-hud-v3-chevron" aria-hidden="true" />
      <span className="t-status-detail">{detail}</span>
      <dl className="t-status-stats">
        <div>
          <dt>ATK</dt>
          <dd>{atk}</dd>
        </div>
        <div>
          <dt>DEF</dt>
          <dd>{defn}</dd>
        </div>
        <div>
          <dt>SPD</dt>
          <dd>{effectiveSpd(unit)}</dd>
        </div>
        <div>
          <dt>MOV</dt>
          <dd>{unit.move}</dd>
        </div>
      </dl>
    </button>
  );
}

function useNoHealGoal(battle: ReturnType<typeof useBattleStore.getState>["battle"]) {
  const missionId = useBattleStore(s=>s.selectedMissionId);
  const field = useBattleStore(s=>s.progression?.fieldOps);
  const context = useBattleStore(s=>s.currentFieldContext);
  const runId = useBattleStore(s=>s.currentRunKey);
  const practice = useBattleStore(s=>s.chapterMode || s.selectedTrialLevel!==null || !!s.replayRun || !!s.lastHowl || !!s.siegePractice || !!s.squadDefense);
  return noHealDecision(battle,getMissionDef(missionId),field,context,runId,practice);
}

function ObjectiveChip({ holdMoveLoss = 0 }: { holdMoveLoss?: number }) {
  const battle = useBattleStore((s) => s.battle);
  const noHealGoal = useNoHealGoal(battle);
  const [expanded, setExpanded] = useState(false);
  const displayedHp = useBattleStore(s=>s.displayHp);
  const busy = useBattleStore(s=>s.busy);
  const missionId = useBattleStore((s) => s.selectedMissionId);
  const trialLevel = useBattleStore((s) => s.selectedTrialLevel);
  const trials = useBattleStore((s) => s.progression?.signalTrials);
  const mission = trialLevel!==null ? relayPressureMission(trialLevel,signalTrialRevision(trialLevel,trials)) : missionId===COLD_ID?COLD_APPROACH_DISPLAY:getMissionDef(missionId);
  const acceptedContext = useBattleStore((s) => s.currentFieldContext);
  const onboardingEnabled = useBattleStore((s) => s.onboardingEnabled);
  const onboardingStageId = useBattleStore((s) => s.onboardingStageId);
  const training = !mission && onboardingEnabled;
  const trainingEncounter = training ? resolveCurrentEncounter(true, onboardingStageId) : null;
  const trainingCue = training ? foundationBattleGuidance(battle, onboardingStageId) : null;
  const rulesText = missionHud(battle);
  const liveGoal = mission ? missionLiveProgress(battle) : null;
  const directive = objectiveDirective(battle);
  const objective = battle.objective;
  const activeHound = battle.reinforcement;
  const acceptedWindow = mission ? fieldWindow(mission, acceptedContext) : null;
  const packBoughtTime = Boolean(acceptedWindow?.delayed && activeHound &&
    !activeHound.spawned && acceptedWindow.actualRound === activeHound.triggerRound);
  const deadAir=useBattleStore(s=>s.c11Objective);
  const deadRun=useBattleStore(s=>s.selectedMissionId===DEAD_AIR_ID);
  const siege=useBattleStore(s=>s.siegePractice);
  const squadDefense=useBattleStore(s=>s.squadDefense);
  if(squadDefense){
    const v=squadDefense.view,rtMap=squadDefense.mode==="realtime"?squadDefense.map:undefined;
    const rtView=rtMap&&v&&"elapsedMs" in v?v:undefined;
    const map=rtMap??DEFENSE_MAP;
    const waveCount=Math.max(...map.arrivals.map(a=>a.wave));
    const detail=squadDefense.phase==="setup"?"Select a defender, then a legal tile. Select a skill to see its true footprint.":"Defenders attack automatically without moving. Enemies follow the marked lanes.";
    return <button type="button" className={`t-obj-chip t-hud-card ${expanded?"is-expanded":""}`} onClick={()=>setExpanded(x=>!x)} aria-expanded={expanded} aria-label="Squad defense status">
      <span className="t-hud-v3-kicker">{squadDefense.challenge?`STAGE ${squadDefense.challenge.stageIndex+1}/${(squadDefense.challenge.version===6||squadDefense.challenge.version===7)&&squadDefense.challenge.stageIndex>=50?"∞":stagesFor(squadDefense.challenge).length} · ${!!squadDefense.challenge.origin?"CHECKPOINT · ":""}${(squadDefense.challenge.bank+(v?.stopped??0)*100).toLocaleString("en-US")} PTS`:squadDefense.training?"SPECIALIZATION TRAINING":(squadDefense.personal?"YOUR SQUAD":rtMap?"REAL-TIME DEFENSE":"SQUAD DEFENSE")+" · TRAINING"}</span><strong>{v?`RELAY ${v.integrity}/${map.integrity}${rtView?` · ${defenseTime(rtView.elapsedMs)}`:""}`:"DEPLOY SQUAD"}</strong><span className="t-objective-summary">{v?`WAVE ${v.wave}/${waveCount} · STOP ${v.stopped}/${v.total}`:`PLACED ${squadDefense.kit.filter(u=>squadDefense.placement[u.id]).length}/3${rtMap?` · ${rtMap.cols}×${rtMap.rows}`:""}`}</span><span className="t-objective-detail">{detail}</span><ChevronDown className="t-hud-v3-chevron" aria-hidden="true"/>
    </button>;
  }
  if(siege){
    const summary=`RELAY ${siege.integrity}/2 · STOP ${siege.stopped}/3`;
    const detail="Each runner reaching the relay or an adjacent side spends its action breaching it. Stop all three assaults; two breaches fail.";
    return <button type="button" className={`t-obj-chip t-hud-card ${expanded?"is-expanded":""}`} onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded} aria-label={`Defend relay. ${summary}. ${detail}`}>
      <span className="t-hud-v3-kicker">{siege.skillTraining?"SPECIALIZATION TRAINING":"RELAY SIEGE · TRAINING"}</span><strong>DEFEND RELAY</strong>
      <span className="t-objective-summary">{summary}</span><span className="t-objective-detail">{detail}</span>
      <ChevronDown className="t-hud-v3-chevron" aria-hidden="true"/>
    </button>;
  }
  if(deadRun&&deadAir){
    const goal={inspect:"Inspect the terminal",pickup:"Recover the key",extract:"Extract the bearer",extracted:"Bearer extracted"}[deadAir.phase];
    const bearer=deadAir.carrierId?battle.units.find(u=>u.id===deadAir.carrierId):null;
    const instruction = {inspect:"Move next to the terminal, then inspect.",pickup:"Move onto the key tile, then take the key.",extract:"Move the key bearer onto the extraction tile.",extracted:"Wait for the server to confirm the result."}[deadAir.phase];
    const detail = bearer ? `${bearer.name} has the key. ${instruction}` : instruction;
    return <button type="button" className={`t-obj-chip t-hud-card c11-obj ${expanded ? "is-expanded" : ""}`}
      onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}
      title={expanded ? detail : undefined} aria-label={`Mission objective: ${goal}. ${expanded ? detail : "Tap for details."}`}>
      <span className="t-hud-v3-kicker">Mission objective</span>
      <strong>{goal}</strong>
      <span className={`t-objective-summary${bearer ? " c11-bearer" : ""}`}>{bearer ? `Key bearer: ${bearer.name}` : deadAir.phase === "inspect" ? "Find the marked terminal" : deadAir.phase === "pickup" ? "Reach the marked key tile" : deadAir.phase === "extracted" ? "Awaiting confirmation" : "Reach the extraction tile"}</span>
      <span className="t-objective-detail">{detail}</span>
      <ChevronDown className="t-hud-v3-chevron" aria-hidden="true" />
    </button>;
  }
  if (!rulesText && !mission?.challenge && !objective && !training) return null;
  const jammed = objective?.type === "RECOVER" && !recoverSignalOpen(battle);
  const title =
    objective?.type === "RECOVER"
      ? jammed
        ? "Recover — Signal Jammed"
        : "Recover — Signal Open"
      : objective?.type === "SURVIVE"
        ? "Survive"
        : objective?.type === "HOLD"
          ? objective.relayRoute ? "Crosslink" : "Hold"
          : objective?.type === "INTERCEPT"
            ? "Intercept"
            : objective?.type === "BOSS"
              ? "Defeat Commander"
              : training ? onboardingStageId === "solo-1" ? "DEFEAT THE SCOUT" : onboardingStageId === "solo-2" ? "DEFEAT BOTH SCOUTS" : "DEFEAT HOSTILES" : mission?.name || "Objective";
  const body =
    objective?.type === "RECOVER"
      ? jammed
        ? recoverGuidance(battle).action
        : "Reach the relay and recover"
      : rulesText;
  const extras = [
    battle.directive?.supportCooldownExtra ? `Support cooldowns +${battle.directive.supportCooldownExtra}` : "",
    battle.directive?.maxRounds ? `${Math.max(0, battle.directive.maxRounds - battle.round + 1)} rounds left` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const roundCap =
    objective && (objective.type === "HOLD" || objective.type === "SURVIVE")
      ? objective.duration
      : mission?.challenge?.type === "TURN_LIMIT"
        ? mission.challenge.limit
        : null;
  // The expanded objective card names the current holder, so another unit
  // can leave to screen without guessing which body is keeping the checkpoint.
  const holders = objective?.type === "HOLD" && objective.terminal && battle.outcome === "ongoing"
    ? battle.units.filter(u=>u.team==="ally" && !u.defeated &&
        Math.abs(u.c-objective.terminal.c)+Math.abs(u.r-objective.terminal.r)<=(objective.holderRadius??objective.radius??0)).map(u=>u.name)
    : null;
  const holderInfo=holders ? (holders.length ? `On the relay: ${holders.join(", ")}. ` : "No ally on the relay. ") : "";
  const courier=objective?.type==="INTERCEPT"&&battle.outcome==="ongoing"
    ? battle.units.find(u=>u.id===objective.targetId&&!u.defeated) : undefined;
  const courierSlowed=!!courier&&!busy&&courier.statuses.some(s=>s.type==="SPD_DOWN");
  const courierHp=courier?`${displayedHp[courier.id]??courier.hp}/${courier.maxHp} HP`:null;
  const escapeCue = !busy ? courierExitDecision(battle) : null;
  const courierInfo=courier&&courierHp?`Courier: ${courierHp}${courierSlowed?", slowed":""}. `:"";
  const count=objective?.type==="SURVIVE"&&battle.outcome==="ongoing"
    ? Math.max(0,objective.duration-objective.progress) : null;
  const wounded=count!==null?battle.units.reduce<{name:string;hp:number;maxHp:number}|null>((lowest,u)=>{
    const hp=displayedHp[u.id]??u.hp;
    return u.team==="ally"&&hp>0&&hp<u.maxHp&&(!lowest||hp*lowest.maxHp<lowest.hp*u.maxHp)
      ?{name:u.name,hp,maxHp:u.maxHp}:lowest;
  },null):null;
  const survivalInfo=wounded?`Lowest relative health: ${wounded.name}, ${wounded.hp}/${wounded.maxHp} HP. `:"";
  const detailsRound=count&&count>0?`${count} ${count===1?"round":"rounds"} left. `:"";
  const holdMoveInfo = holdMoveLoss > 0 ? `Moves marked −${holdMoveLoss} reset your HOLD progress immediately. Other legal moves preserve current control; enemies may still contest it. ` : "";
  const detail = training ? trainingCue?.copy || trainingEncounter?.teaching || "" : `${holdMoveInfo}${noHealGoal ? noHealGoal.detail + " " : ""}${holderInfo}${courierInfo}${escapeCue ? escapeCue.detail + " " : ""}${detailsRound}${survivalInfo}${directive.action}${body && objective?.type !== "RECOVER" ? ` ${body}` : ""}${extras ? ` · ${extras}` : ""}`;
  // Keep the task distinct from its live state in the fixed mobile HUD card.
  // The longer objective and rules remain available in the existing details.
  const heading = !training && objective?.type === "RECOVER"
    ? objective.completed ? "RELAY RECOVERED" : objective.jammerId ? "CARRIER JAM" : objective.squadExtractionRadius!=null ? "PACK EXTRACTION" : "RECOVER RELAY"
    : !training && objective?.type === "INTERCEPT" ? "INTERCEPT COURIER" : liveGoal || title;
  const summary = training ? trainingCue?.title || "DEFEAT HOSTILES"
    : objective?.type === "RECOVER" && objective.completed ? "OBJECTIVE COMPLETE"
    : objective?.type === "INTERCEPT"
      ? courierHp ? escapeCue ? `${escapeCue.compact} · ${courierHp}` : `${courierHp}${courierSlowed?" · SLOWED":""}` : liveGoal === "COURIER STOPPED" || liveGoal === "COURIER ESCAPED" ? liveGoal : "BEFORE THE EXIT"
      : count!==null ? `${count} ${count===1?"ROUND":"ROUNDS"} LEFT` : holdMoveLoss>0 ? `−${holdMoveLoss} = RESET` : directive.status;
  return (
    <button type="button" title={expanded ? detail : undefined} className={`t-obj-chip t-hud-card ${training ? "is-training" : ""} ${expanded ? "is-expanded" : ""}`} onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} aria-label={`Mission objective: ${liveGoal || title}. ${expanded ? detail + " Tap to close details." : summary + ". " + (noHealGoal?.detail ?? "") + " Tap for details."}`}>
      <span className="t-hud-v3-kicker">{training ? "Training objective" : noHealGoal?.kicker ?? "Mission objective"}</span>
      <strong>{heading}</strong>
      <span className="t-objective-summary" key={heading + summary} data-objective-state={objective?.type === "HOLD" ? summary : undefined} data-courier-exit-state={escapeCue?.state}>{summary}</span>
      <span className="t-objective-detail">{detail}</span>
      <ChevronDown className="t-hud-v3-chevron" aria-hidden="true" />
      <span className="t-objective-directive">{directive.status}</span>
      <small className="t-objective-action">{directive.action}</small>
      {packBoughtTime ? <small data-player-voice-hound="true">HOUND HELD BACK! · ARRIVES ROUND {activeHound!.triggerRound}</small> : null}
      {body ? <span>{body}{extras ? ` · ${extras}` : ""}</span> : extras ? <span>{extras}</span> : null}
      {mission?.challenge ? <small>OPTIONAL / {mission.challenge.label}</small> : null}
      {roundCap ? (
        <div className="t-obj-rounds">
          <em>{objective?.type === "HOLD" || objective?.type === "SURVIVE" ? `${directive.progress}/${directive.total} ${objective.type==="SURVIVE"?"ROUNDS":"CONTROL"}` : `Round ${battle.round}/${roundCap}`}</em>
          <span className="t-obj-dots" aria-hidden="true">
            {Array.from({ length: Math.min(roundCap, 8) }, (_, i) => (
              <i key={i} className={i < (objective?.type === "HOLD" || objective?.type === "SURVIVE" ? objective.progress : battle.round) ? "on" : ""} />
            ))}
          </span>
        </div>
      ) : null}
    </button>
  );
}

function SkillHud({ actionStates, usedSkillId, counters, historicalReplay }: { historicalReplay: boolean; actionStates: ReturnType<typeof deriveBattlePresentation>["actions"]; usedSkillId: string | null; counters: ReadonlyMap<string, readonly string[]> }) {
  const battle = useBattleStore((s) => s.battle);
  const noHealGoal = useNoHealGoal(battle);
  const busy = useBattleStore((s) => s.busy);
  const selectSkill = useBattleStore((s) => s.selectSkill);
  const selectRecover = useBattleStore((s) => s.selectRecover);
  const actor = battle.units.find((u) => u.id === battle.activeId);
  const allyTurn = !!(actor && actor.team === "ally" && !actor.hasActed && !actor.defeated && !busy && battle.outcome === "ongoing");
  const skills = actor ? availableSkills(battle, actor) : [];
  const deadAir=useBattleStore(s=>s.selectedMissionId===DEAD_AIR_ID?s.c11Objective:null);
  const interact=useBattleStore(s=>s.interactC11);
  const op=deadAir?.phase;
  const marker=op==="inspect"?deadAir?.terminal:op==="pickup"?deadAir?.key:op==="extract"?deadAir?.extraction:null;
  const range=marker&&actor?Math.abs(actor.c-marker.c)+Math.abs(actor.r-marker.r):Infinity;
  const deadReady=allyTurn&&actor&&!actor.id.startsWith("pet:")&&
    (op==="inspect"?range<=1:range===0&&(op!=="extract"||actor.id===deadAir?.carrierId));
  const recoveryMission = !deadAir && battle.objective?.type === "RECOVER" && !battle.objective.completed;
  const recoverReady = canRecover(battle);
  if (actor?.team === "enemy") {
    return (
      <div className="t-actions t-actions-enemy" aria-live="polite">
        <div className="t-enemy-command">
          <Swords className="t-enemy-command-icon" aria-hidden="true" />
          <span>ENEMY ACTION</span>
          <small>{actor.name}</small>
        </div>
      </div>
    );
  }
  return (
    <div className={`t-actions${recoveryMission || op && op !== "extracted" ? " has-obj" : ""}`} aria-label="Combat actions">
      {([0, 1, 2] as const).map((i) => {
        const sk = skills[i];
        const on = battle.actionSkillId && sk && battle.actionSkillId === sk.id;
        const cooling = sk && !sk.ready;
        const counter = !!sk && counters.has(sk.id);
        const presentation = sk ? getActionPresentation(sk) : null;
        const reason = sk && sk.id === usedSkillId ? "USED" : actionStates.find(state => state.id === sk?.id)?.reason || "WAIT";
        // Ally auras cast immediately. Reuse the engine geometry on the accepted
        // board so players can see the opportunity before committing the action.
        const coverage = !historicalReplay && allyTurn && reason === "READY" && actor && sk && ((sk.targetType === "ALLY_AOE" && sk.effects.some(e => e.kind === "status" && e.on === "aoe_allies"))||
          (sk.targetType==="ENEMY_AOE"&&(sk.id==="alpha-dominance-v1"||sk.id==="alpha-dominance-training-v1")))
          ? resolveSkillTargets(battle.units, actor, sk) : null;
        const teammates = coverage?.filter(u => u.id !== actor?.id).map(u => u.name) ?? [];
        const enemyAura=sk?.targetType==="ENEMY_AOE";
        const coverageText = coverage ? (enemyAura?(coverage.length?"Enemies in range: "+teammates.join(", "):"No enemies in range"):(teammates.length ? `In range: you and ${teammates.join(", ")}` : "Only you in range")) : null;
        const noHealCost = !historicalReplay && allyTurn && (reason === "READY" || reason === "CANCEL") && breaksNoHealGoal(noHealGoal,sk);
        const caption = noHealCost ? "NO-HEAL ✕" : coverage ? (enemyAura?`${coverage.length} ENEMIES`:coverage.length === 1 ? "SELF" : `${coverage.length} UNITS`) : reason === "CANCEL" ? "AIMING" : reason;
        const tier = sk && actor ? combatTier(actor, sk.id) : "base";
        const rankLabel = sk && actor ? skillRankLabel(actor, sk.id) : null;
        const effect = sk && actor ? skillEffectView(sk, actor.growth,
          sk.cooldownMax + supportCooldownExtra(battle.directive, actor, sk)) : null;
        const effectText = effect ? [`R${effect.rank}`, effect.discipline?.toUpperCase(), effect.geometry, ...effect.effects,
          sk?.name === "WIDE LUNGE" ? sk.desc : null].filter(Boolean).join(" · ") : "";
        return (
          <button
            key={i}
            type="button"
            className={`t-act t-growth-${tier} ${on ? "on" : ""} ${cooling ? "cooling" : ""} ${presentation ? `kind-${presentation.archetype} fx-${presentation.effectClass}` : ""}`}
            disabled={!allyTurn || !sk || !!cooling}
            data-counter-ready={counter || undefined}
            data-no-heal-cost={noHealCost || undefined}
            aria-pressed={!!on}
            aria-label={sk ? `${sk.slot} ${sk.name}. ${rankLabel ? rankLabel + ". " : ""}${reason === "CANCEL" ? "Targeting. Tap again to cancel" : reason}. ${effectText}${counter ? ". Can interrupt an incoming attack if control lands" : ""}${coverageText ? `. ${coverageText}` : ""}${noHealCost ? `. ${NO_HEAL_CONSEQUENCE}` : ""}` : `Empty slot A${i + 1}`}
            title={[effectText, coverageText, noHealCost ? NO_HEAL_CONSEQUENCE : null].filter(Boolean).join(" · ") || undefined}
            onClick={() => {
              if (!sk) return;
              unlockAudio();
              selectSkill(sk.id);
            }}
          >
            <span className="t-act-keyline" aria-hidden="true">
              <span className="slot">{sk?.slot ?? `A${i + 1}`}</span>
              {rankLabel ? <span className={`t-skill-rank${rankLabel === "SIGNATURE" ? " is-signature" : ""}`} title={rankLabel}>{rankLabel === "SIGNATURE" ? "SIG" : rankLabel === "TRAINED" ? "TRN" : rankLabel}</span> : null}
            </span>
            <ActionArt src={sk ? tacticalActionImageForSkill(sk.id) : null} archetype={presentation?.archetype} />
            <span className="name">{sk?.name ?? "—"}</span>
            <span className="meta" data-action-state={reason} data-squad-coverage={coverage?.length} style={noHealCost ? {color:"#ffc68b"} : undefined}>{counter ? <Radio aria-hidden="true" /> : null}{caption}</span>
          </button>
        );
      })}
      {op&&op!=="extracted"?<button type="button" className={`t-act t-act-obj ${deadReady?"on":"cooling"}`}
        aria-label={op==="inspect"?"Inspect terminal":op==="pickup"?"Pick up key":"Extract bearer"}
        disabled={!deadReady} onClick={()=>{unlockAudio();interact(op);}}>
        <span className="t-act-keyline" aria-hidden="true"><span className="slot">OBJ</span></span><ActionArt src={tacticalActionImageForCommand("recover")} archetype={RECOVER_PRESENTATION.archetype}/>
        <span className="name">{op==="inspect"?"INSPECT":op==="pickup"?"TAKE KEY":"EXTRACT"}</span>
        <span className="meta">{deadReady?"READY":op==="extract"?"BEARER ONLY":"REACH TARGET"}</span>
      </button>:null}
      {recoveryMission ? (
        <button
          type="button"
          className={`t-act t-act-obj kind-${RECOVER_PRESENTATION.archetype} fx-${RECOVER_PRESENTATION.effectClass} ${recoverReady ? "on" : "cooling"}`}
          disabled={!allyTurn || !recoverReady}
          aria-label={recoverReady && allyTurn ? "Recover. Complete objective, consumes action." : `Recover unavailable. ${recoverGuidance(battle).action}`}
          onClick={() => {
            unlockAudio();
            selectRecover();
          }}
        >
          <span className="t-act-keyline" aria-hidden="true"><span className="slot">OBJ</span></span>
          <ActionArt src={tacticalActionImageForCommand("recover")} archetype={RECOVER_PRESENTATION.archetype} />
          <span className="name">RECOVER</span>
          <span className="meta">{!allyTurn ? "WAIT" : recoverReady ? "READY" : !recoverSignalOpen(battle) ? `ROUND ${Math.ceil(battle.round / (battle.directive?.recoverEveryRounds || 1)) * (battle.directive?.recoverEveryRounds || 1)}` : battle.objective?.type === "RECOVER" && battle.objective.jammerId && !jammerRoute(battle) ? "PAIR UP" : "GET CLOSER"}</span>
        </button>
      ) : null}
    </div>
  );
}

// A receipt for the displacement the renderer just accepted, not a prediction
// of BFS steps. Clear it on activation changes or when the short cue expires.
function useMoveTrace(actor: CombatUnit | undefined, turn: number) {
  const prior = useRef<{ id: string; turn: number; cell: FacingCell } | undefined>(undefined);
  const [trace, setTrace] = useState<{ from: FacingCell; to: FacingCell }>();
  const id = actor?.team === "ally" ? actor.id : undefined;
  const c = actor?.c;
  const r = actor?.r;
  const moved = actor?.hasMoved;
  useLayoutEffect(() => {
    const previous = prior.current;
    prior.current = id && c !== undefined && r !== undefined ? { id, turn, cell: { c, r } } : undefined;
    const current = prior.current;
    const changed = current && previous && previous.id === current.id && previous.turn === turn &&
      (previous.cell.c !== current.cell.c || previous.cell.r !== current.cell.r);
    setTrace(moved && changed ? { from: previous.cell, to: current.cell } : undefined);
  }, [id, turn, c, r, moved]);
  return { trace, clearTrace: () => setTrace(undefined) };
}

export function BattleScreen() {
  const lastHowl = useBattleStore(s => s.lastHowl);
  const siege=useBattleStore(s=>s.siegePractice);
  const squadDefense=useBattleStore(s=>s.squadDefense);
  const isSetup=squadDefense?.phase==="setup";
  const rtMap=squadDefense?.mode==="realtime"?squadDefense.map:undefined;
  const defenseMap=rtMap??DEFENSE_MAP;
  const rtView=rtMap&&squadDefense?.view&&"elapsedMs" in squadDefense.view?squadDefense.view:undefined;
  const gridCols=rtMap?.cols??GRID_COLS, gridRows=rtMap?.rows??GRID_ROWS;
  const projectCell=useMemo(()=>rtMap?(c:number,r:number)=>realtimeFieldPercent(c,r,rtMap):fieldPercent,[rtMap]);
  const [squadCoverageVisible,setSquadCoverageVisible]=useState(false);
  useEffect(()=>setSquadCoverageVisible(false),[isSetup,squadDefense?.selected,squadDefense?.skillIndex]);
  const selectedDefender=squadDefense?.kit.find(u=>u.id===squadDefense.selected);
  const selectedCell=squadDefense?.placement[squadDefense.selected];
  const coverage=useMemo(()=>selectedDefender&&selectedCell&&isSetup
    ? (rtMap?rtDefenseCoverage(rtMap,selectedDefender,selectedCell):defenseCoverage(selectedDefender,selectedCell))[squadDefense.skillIndex]:null,
    [selectedDefender,selectedCell,isSetup,rtMap,squadDefense?.skillIndex]);
  const trainingSession=squadDefense?.training;
  const selectedSkill=isSetup&&selectedDefender?unitSkills(selectedDefender).map(s=>rtThrustSkill(s,rtMap?.thrustPolicy))[squadDefense.skillIndex]:undefined;
  // Aimed skills show reach only: automated defense has no chosen target in setup.
  // Untargeted skills have an exact self-centered footprint.
  const defensePreviewCells=useMemo(()=>{
    if(!coverage||!selectedDefender||!selectedCell||!selectedSkill)return [];
    const aimed=skillNeedsTargetPick(selectedSkill);
    const aimTarget={...selectedDefender,...selectedCell};
    const aim=aimed?Array.from({length:gridCols*gridRows},(_,i)=>({c:i%gridCols,r:Math.floor(i/gridCols)})).filter(cell=>inSkillRange(aimTarget,cell,selectedSkill)):[];
    const showEffect=!aimed;
    const set=new Map<string,{c:number;r:number;aim:boolean;effect:boolean;coverage:boolean}>();
    if(showEffect)for(const cell of coverage.cells)set.set(cellKey(cell.c,cell.r),{...cell,aim:false,effect:true,coverage:true});
    for(const cell of aim){const key=cellKey(cell.c,cell.r),old=set.get(key);set.set(key,{...cell,aim:true,effect:old?.effect??false,coverage:true});}
    return [...set.values()];
  },[coverage,selectedDefender,selectedCell,selectedSkill,gridCols,gridRows]);

  const wholeCoverage=useMemo(()=>isSetup&&squadDefense?(rtMap?rtSquadLaneCoverage(rtMap,squadDefense.kit,squadDefense.placement):squadLaneCoverage(squadDefense.kit,squadDefense.placement as import("../combat/squadDefense").DefensePlacement)):null,[isSetup,rtMap,squadDefense?.kit,squadDefense?.placement]);
  const deploymentCells=rtMap?.placementCells??DEFENSE_CELLS;
  const legalDefenseCells=useMemo(()=>isSetup&&squadDefense?deploymentCells.filter(p=>rtMap?rtLegalPlacement(rtMap,squadDefense.placement,squadDefense.selected,p):legalPlacement(squadDefense.placement as import("../combat/squadDefense").DefensePlacement,squadDefense.selected as import("../combat/squadDefense").DefenderId,p)):[],[isSetup,rtMap,deploymentCells,squadDefense?.selected,squadDefense?.placement]);
  const laneLines=useMemo(()=>squadDefense?Object.entries(defenseMap.paths).map(([lane,path])=>({lane,entry:projectCell(path[0].c,path[0].r),points:path.map(p=>{const x=projectCell(p.c,p.r);return x.x+","+x.y}).join(" ")})):[],[!!squadDefense,defenseMap,projectCell]);
  const nextWave=rtMap?(rtView?rtView.nextWave:1):null;
  const nextLanes=useMemo(()=>rtMap&&nextWave!==null?[...new Set(rtMap.arrivals.filter(a=>a.wave===nextWave).map(a=>a.lane))]:[],[rtMap,nextWave]);
  const nextKinds=useMemo(()=>rtMap&&nextWave!==null?Object.entries(rtMap.arrivals.filter(a=>a.wave===nextWave).reduce<Record<string,number>>((m,a)=>(m[a.kind]=(m[a.kind]??0)+1,m),{})).map(([kind,n])=>n+" "+kind.toUpperCase()).join(" · "):"",[rtMap,nextWave]);
  const nextIncoming=rtMap&&nextWave!==null?`WAVE ${nextWave} · ${nextLanes.map(l=>l.toUpperCase()).join(" / ")}${rtView?.nextWaveMs!=null?` · ${Math.max(0,Math.ceil((rtView.nextWaveMs-rtView.elapsedMs)/1000))}s`:""}`:null;
  const projectUnit=(u:FacingCell&{id?:string})=>{const at=u.id&&rtView?.positions[u.id]||u;return projectCell(at.c,at.r);};
  useEffect(()=>{
    if(!squadDefense)return;
    const handle=()=>{if(document.hidden)useBattleStore.getState().pauseSquadDefense();};
    document.addEventListener("visibilitychange",handle);
    return()=>{document.removeEventListener("visibilitychange",handle);useBattleStore.getState().pauseSquadDefense();};
  },[!!squadDefense]);
  const battle = useBattleStore((s) => s.battle);
  const activeRulesetVersion = useBattleStore(s => s.activeRulesetVersion);
  const units = battle.units;
  const rosterArt = livingAtlasRoster(units);
  useEffect(()=>queueLivingAtlasWarm(rosterArt),[rosterArt]);
  const mode = useBattleStore((s) => s.battle.mode);
  const activeId = useBattleStore((s) => s.battle.activeId);
  const inspectId = useBattleStore((s) => s.battle.inspectId);
  const actionSkillId = useBattleStore((s) => s.battle.actionSkillId);
  const lastActionSkillId = useBattleStore((s) => s.lastActionSkillId);
  const combatMoment = useBattleStore((s) => s.combatMoment);
  const combatFx = useBattleStore((s) => s.combatFx);
  const pendingContactFxId = useBattleStore((s) => s.pendingContactFxId);
  const enemyScene = useBattleStore((s) => s.enemyScene);
  const displayHp = useBattleStore((s) => s.displayHp);
  const travelActors = new Set(rtMap?[]:combatFx.filter(fx=>combatFxTravelKind(fx.name)==="dash" && fx.actorId).map(fx=>fx.actorId));
  // The hostile attack scene renders the moving actor. Hide its stationary
  // sprite for that scene only; ranged attackers keep their board presence.
  if (enemyScene && (enemyScene.style === "melee" || enemyScene.style === "heavy")) travelActors.add(enemyScene.actorId);
  const banner = useBattleStore((s) => s.banner);
  const floats = useBattleStore((s) => s.floats);
  const consequences = useBattleStore((s) => s.consequences);
  const pendingThreats = useBattleStore((s) => s.threats);
  const initiativeQueue = useBattleStore((s) => s.queue);
  const attackingId = useBattleStore((s) => s.attackingId);
  const impactId = useBattleStore((s) => s.impactId);
  const impactKey = useBattleStore((s) => s.impactKey);
  const muted = useBattleStore((s) => s.muted);
  const ticker = useBattleStore((s) => s.ticker);
  const busy = useBattleStore((s) => s.busy);
  const selectCell = useBattleStore((s) => s.selectCell);
  const skipTurn = useBattleStore((s) => s.skipTurn);
  const cancel = useBattleStore((s) => s.cancel);
  const toggleMute = useBattleStore((s) => s.toggleMute);
  const objective = useBattleStore((s) => s.battle.objective);
  const deadAir=useBattleStore(s=>s.selectedMissionId===DEAD_AIR_ID?s.c11Objective:null);
  const deadAttempt=useBattleStore(s=>s.c11State?.activeAttempt&&s.c11State.activeAttempt.runId===s.currentRunKey&&!s.replayRun?s.c11State.activeAttempt:null);
  const deadMarker=deadAir?.phase==="inspect"?deadAir.terminal:deadAir?.phase==="pickup"?deadAir.key:deadAir?.phase==="extract"?deadAir.extraction:null;

  const selectedMission = useBattleStore((s) => s.selectedMissionId);
  const presentationRun = useBattleStore(s=>s.currentRunKey);
  useEffect(()=>warmHowlPressure(),[presentationRun]);
  const rc4 = useRC4CombatPresentation(selectedMission===DEAD_AIR_ID?presentationRun:null);
  const presentationMotion=useSyncExternalStore(subscribeCombatPresentation,readCombatPresentation,readCombatPresentation);
  useEffect(() => {
    if(presentationMotion.enabled && selectedMission===DEAD_AIR_ID && presentationRun)void preloadCombatPresentationAssets();
    return () => {if(presentationRun)resetCombatPresentation(presentationRun);};
  },[selectedMission,presentationRun,presentationMotion.enabled]);
  const mission = selectedMission===DEAD_AIR_ID?DEAD_AIR_DISPLAY:selectedMission===COLD_ID?COLD_APPROACH_DISPLAY:getMissionDef(selectedMission);
  const relit = !lastHowl && selectedMission === "dead-relay-courier";
  const fieldArt = missionBattlefield(siege||squadDefense?getMissionDef(rtMap?.artKey??"field-relay-recovery"):mission).art;
  const sceneArt = deadRelayArt(fieldArt, relit);
  const historicalReplay=useBattleStore(s=>!!s.replayRun);
  const courierEscape = useMemo(() => !siege && !historicalReplay && !busy ? courierExitDecision(battle) : null, [siege,historicalReplay,busy,battle]);
  const hybrid=!historicalReplay&&tacticalHybridEnabled();
  const standardHybrid=useTacticalMotionPolicy(hybrid);
  const tacticalField=useRef<HTMLDivElement>(null);
  const battleRoot=useRef<HTMLDivElement>(null);
  const fxV2Mode=useTacticalFxV2Mode(mission?.activity === "FIELD_OP" && !historicalReplay && !lastHowl,presentationRun);
  const fxV3Mode=useCombatFxV3(mission?.activity === "FIELD_OP" && !historicalReplay && !lastHowl,presentationRun,tacticalField,battleRoot,battle);
  const v3Animated=fxV3Mode==="standard"||fxV3Mode==="low";
  const [tacticalArtReady,setTacticalArtReady]=useState<string|null>(null);
  useTacticalHybridLens(tacticalField,standardHybrid&&!v3Animated&&!lastHowl&&!squadDefense&&tacticalArtReady===sceneArt,presentationRun,busy,presentationMotion.exchange);
  const unifiedHound = useUnifiedHoundArt();
  useEffect(() => { preloadAttackSheets(relit); }, [relit]);
  useEffect(() => { if(standardHybrid && unifiedHound) preloadHoundStrikeSheets(units); }, [standardHybrid,unifiedHound,units]);
  const onboardingEnabled = useBattleStore((s) => s.onboardingEnabled);
  const onboardingStageId = useBattleStore((s) => s.onboardingStageId);
  const reinforcement = useBattleStore((s) => s.battle.reinforcement);
  const signalCarrierId = useBattleStore((s) => s.battle.signalCarrierId);
  const hostIdentity = useBattleStore((s) => s.identity);
  const identity = useBattleStore((s) => s.squadDefense?.personal?.identity??s.identity);

  // Resolve once per owned appearance, not per token or simulation tick.
  // Personal defense uses its frozen account snapshot; loan and replay may not
  // borrow the current owner's visual identity or trigger its atlas decoding.
  const ownVisual=useMemo(()=>tacticalBattleAppearance(identity,{
    historical:historicalReplay,loan:!!siege||!!squadDefense&&!squadDefense.personal,current:!squadDefense,
  }),[identity,hostIdentity,historicalReplay,!!siege,!!squadDefense,!!squadDefense?.personal]);
  const equippedArt = useBattleSkinArt({equippedBattleSkinKey:ownVisual.skinKey},standardHybrid&&!historicalReplay,
    !busy&&!combatFx.length&&!enemyScene&&!actionSkillId);
  const ownedFallback=equippedArt?undefined:ownVisual.fallback;
  const standardFieldModel=!!ownVisual.fieldModel&&!equippedArt;
  const raisedCaptions=useMemo(()=>historicalReplay?new Set<string>():raisedEnemyCaptions(units,
    objective?.type==="INTERCEPT"?objective.targetId:undefined,signalCarrierId??undefined),
  [historicalReplay,units,objective,signalCarrierId]);
  const captionActive=historicalReplay?undefined:units.find(u=>u.id===activeId);
  const houndFactoryScene = useMemo(()=>{
    if(!standardHybrid || !unifiedHound || !enemyScene || enemyScene.from.r!==enemyScene.to.r) return undefined;
    const actor=units.find(u=>u.id===enemyScene.actorId);
    const facing=facingToward(enemyScene.from,enemyScene.to,"front");
    return actor&&houndView(actor,facing)?confirmedHoundStrikeSheet(actor,enemyScene.houndFactoryAction,facing):undefined;
    // Capture only on scene entry without late sheet promotion; policy changes still cut optional art.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[standardHybrid,unifiedHound,enemyScene?.id]);
  const bodyPresence = useMemo(() => new Map(units.map(unit=>[
    unit.id, unitPresence(unit, units, !!equippedArt && isPlayerVisualSlot(unit)),
  ])), [units,equippedArt]);
  const idleTargets = useMemo(() => new Map(units
    .filter(unit => !unit.defeated && (allowDirectional(unit, identity) || (equippedArt && isPlayerVisualSlot(unit)) || houndView(unit, "front") || unit.sprite==="/images/tactical_ops/cnc_map_unit.webp" || unit.sprite==="/images/tactical_ops/ally03.png"))
    .map(unit => [unit.id, nearestOpponent(unit, units)] as const)), [units, identity, equippedArt]);

  // Same legal reachability results feed the board and HOLD warning; no duplicate BFS.
  const legalMoves = useMemo(() => rtMap?[]:moveCellsNow(), [units, activeId, mode, busy, actionSkillId,rtMap]);
  const moves = useMemo(() => new Set(legalMoves.map(c=>cellKey(c.c,c.r))), [legalMoves]);
  const holdMoveWarnings = useMemo(() => !historicalReplay && !lastHowl && mission?.activity === "FIELD_OP" && !busy
    ? holdProgressMoveWarnings(battle,legalMoves) : new Map<string,number>(), [historicalReplay,lastHowl,mission,busy,battle,legalMoves]);
  // The grid is static for a selected ruleset. Preserve its React nodes across turn updates.
  const planningGrid=useMemo(()=>Array.from({length:gridCols*gridRows},(_,i)=>{
    const c=i%gridCols,r=Math.floor(i/gridCols),pos=projectCell(c,r);
    return <i key={`g-${c}-${r}`} style={{left:`${pos.x}%`,top:`${pos.y}%`,...(rtMap?{width:5,height:5,opacity:.40}:{})}}/>;
  }),[gridCols,gridRows,projectCell,rtMap]);
  const holdMoveLoss = holdMoveWarnings.values().next().value ?? 0;
  const training = onboardingEnabled && !mission && !lastHowl && !siege && !squadDefense;
  const presentation = deriveBattlePresentation({ battle, deadAirPhase:deadAir?.phase, activeRulesetVersion, busy, threats: pendingThreats, combatMoment, combatFx, consequences, floats, banner, mission, onboardingStageId: training ? onboardingStageId : null });
  // One visual wind-up per confirmed caster, even when a support skill
  // produces several recipient FX. Never invent a cast from selected skills.
  const castFx = presentation.primaryFx.filter((effect, index, effects) =>
    !!effect.actorId && !!effect.from && effects.findIndex(other => other.actorId === effect.actorId) === index);
  const threats = presentation.threats;
  const actor = presentation.actor;
  const focusedUnit = presentation.mode === "READ" && inspectId !== actor?.id
    ? units.find(unit => unit.id === inspectId && !unit.defeated && unit.hp > 0) : null;
  const { trace, clearTrace } = useMoveTrace(actor, battle.unitTurn);
  const moveFrom = trace && projectCell(trace.from.c, trace.from.r);
  const moveTo = trace && projectCell(trace.to.c, trace.to.r);
  const activeSkill = actionSkillId ? getSkill(actionSkillId) : null;
  const aimedSkill = actor && actionSkillId ? availableSkills(battle, actor).find(skill => skill.id === actionSkillId) : null;
  // Only the four experimental multi-target manual abilities require an
  // explicit preview/confirm step. Normal skills and the RT policy are untouched.
  const manualAimScope=!historicalReplay&&!squadDefense&&presentation.targeting&&!busy&&actor&&aimedSkill&&MANUAL_PREVIEW_IDS.has(aimedSkill.id)
    ? `${presentationRun??siege?.revision??battle.round}|${battle.unitTurn}|${actor.id}|${aimedSkill.id}` : null;
  const [trainingAim,setTrainingAim]=useState<{scope:string;id:string}|null>(null);
  useEffect(()=>{setTrainingAim(previous=>previous?.scope===manualAimScope?previous:null);},[manualAimScope]);
  const trainingAimPlan=useMemo(()=>{
    if(!manualAimScope||trainingAim?.scope!==manualAimScope||!actor||!aimedSkill)return null;
    const anchor=units.find(u=>u.id===trainingAim.id);
    if(!anchor||!presentation.targetIds.includes(anchor.id))return null;
    const targets=resolveSkillTargets(units,actor,aimedSkill,anchor.id);
    if(!targets.length)return null;
    const cells=skillGeometryCells(actor,aimedSkill,anchor,units,anchor.id)
      .filter(cell=>cell.c>=0&&cell.c<gridCols&&cell.r>=0&&cell.r<gridRows);
    return {anchor,targets,cells,chain:aimedSkill.geometry?.shape==="chain",support:aimedSkill.targetType==="ALLY_SINGLE"};
  },[manualAimScope,trainingAim,actor,aimedSkill,units,presentation.targetIds,gridCols,gridRows]);
  const selectManualAnchor=(id:string)=>{
    if(!manualAimScope){useBattleStore.getState().selectTarget(id);return;}
    if(!presentation.targetIds.includes(id)){
      setTrainingAim(null);useBattleStore.getState().selectTarget(id);return;
    }
    if(trainingAimPlan?.anchor.id===id){setTrainingAim(null);useBattleStore.getState().selectTarget(id);return;}
    setTrainingAim({scope:manualAimScope,id});
  };
  const trainingAimCue=manualAimScope
    ? trainingAimPlan?`${trainingAimPlan.targets.length} ${trainingAimPlan.support?"ally":"enemy"} ${trainingAimPlan.targets.length===1?"target":"targets"} · Tap ${trainingAimPlan.anchor.name} again to cast.`
      :"Tap a legal target to preview the actual effect."
    : null;

  const targetingFeedback = !presentation.targeting ? null
    : ticker === skillFailureGuidance("need-target") || ticker === skillFailureGuidance("invalid-target")
      ? presentation.targetIds.length
        ? ticker === skillFailureGuidance("need-target") ? "Missed. Choose a highlighted target." : "Not legal. Choose a highlighted target."
        : "No legal targets. Cancel aiming to choose another action."
      : null;
  const aimedEffect = actor && aimedSkill ? skillEffectView(aimedSkill, actor.growth,
    aimedSkill.cooldownMax + supportCooldownExtra(battle.directive, actor, aimedSkill)) : null;
  const focusPresentation = activeSkill ? getActionPresentation(activeSkill) : null;
  const impactSkill = lastActionSkillId ? getSkill(lastActionSkillId) : null;
  const impactPresentation = impactSkill ? getActionPresentation(impactSkill) : null;
  const allyTurn = presentation.interactive;
  const impact = units.find((u) => u.id === impactId);
  const impactPos = impact ? projectUnit(impact) : null;
  const feelB=!!deadAir&&deadAttempt?.mode==="CANONICAL"&&deadAttempt.planId==="staged-approach"&&deadAirFeelEnabled();
  const feelDamage=feelB&&impactKey>0 ? floats.find(f=>f.unitId===impactId&&f.kind==="dmg") : null;
  const feelFrom=feelDamage&&impact ? combatFx.find(f=>f.targetId===impactId)?.from ?? enemyScene?.from : null;
  const feelOrigin=feelFrom ? projectCell(feelFrom.c,feelFrom.r) : null;
  const feelAngle=feelOrigin&&impactPos ? Math.atan2((impactPos.y-feelOrigin.y)*1.42,impactPos.x-feelOrigin.x)*180/Math.PI : -20;
  // One accent at a time, using the accepted event's existing cleanup clock.
  // Frozen replays retain their shipped view. Dead Air uses the same cue
  // as every live fight; its old contact draws only when no shared cue exists.
  const accent = !historicalReplay
    ? [...floats].reverse().find(f=>f.confirmedBeat) : undefined;
  const accentUnit = accent && units.find(u=>u.id===accent.unitId);
  const accentTarget = accentUnit && projectUnit(accentUnit);
  const accentFrom = accent?.confirmedBeat?.from;
  const accentOrigin = accentFrom && projectCell(accentFrom.c,accentFrom.r);
  const accentAngle = accentOrigin&&accentTarget
    ? Math.atan2((accentTarget.y-accentOrigin.y)*1.35,accentTarget.x-accentOrigin.x)*180/Math.PI : 0;
  const fxThreatKey = threats.map(t => t.id).join("|");
  const fxFloatKey = floats.map(f => f.id).join("|") + ":" + consequences.map(c => c.id).join("|");
  const fxSkillKey = combatFx.map(f => f.name + ":" + (f.actorId || "")).join("|") + ":" + (combatMoment?.id ?? "");
  useTacticalFxV2({
    rootRef: battleRoot,
    mode: v3Animated ? "off" : fxV2Mode,
    runKey: presentationRun,
    activeId,
    attackingId,
    impactId,
    impactKey,
    threatKey: fxThreatKey,
    floatKey: fxFloatKey,
    skillKey: fxSkillKey,
    units,
  });


  useEffect(() => {
    if (!presentation.targeting || busy) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      cancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [presentation.targeting, busy, cancel]);

  return (
    <Profiler id="TacticalCombat" onRender={(_, phase, duration) => {
      if (import.meta.env.DEV) console.info("[Tactical UX render]", { phase, reactRenderMs: Math.round(duration * 10) / 10 });
    }}>
    <div
      ref={battleRoot}
      className={`t-battle t-combat-hud-v3 t-visual-evolution${feelB ? " t-feel-b" : ""}${training ? " is-foundation-training" : ""}${BATTLEFIELD_VNEXT_PREVIEW ? " battlefield-vnext-preview" : ""}${focusPresentation ? ` is-focusing focus-${focusPresentation.targetClass} effect-${focusPresentation.effectClass}` : ""}`}
      data-relay-art={relit || undefined}
      data-tactical-hybrid={hybrid||undefined}
      data-projection="relay-overhead-v1"
      data-realtime-defense={rtMap?.id}
      data-defense-challenge={squadDefense?.challenge?true:undefined}
      data-skill-training={trainingSession?true:undefined}
      data-impact-kind={impactPresentation?.effectClass || "damage"}
      data-decision={presentation.mode}
      data-accepted-threats={presentation.threats.length || undefined}
      data-tactical-fx-v2={fxV2Mode === "off" ? undefined : fxV2Mode}
      data-initiative-count={fxV2Mode === "off" ? undefined : initiativeQueue.length || undefined}
    >
      {!lastHowl?<style>{`/* V2: shared arctic command rail across the real-time and
   classic tactical modes. No animation, asset loading, or outcome changes. */
#tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3 {
 --hud-surface:#09131b;--hud-surface-high:#17262d;--hud-edge:#405461;--hud-signal:#79dbe1;--hud-warm:#f0c676;
 --t-battle-safe-top:max(env(safe-area-inset-top,0px),var(--ah-chrome-top,0px),var(--t-safe-top,0px));
}
#tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3 .t-battle-hud-rail{
 background:#0a131a;box-shadow:inset 0 -1px #765a3d;
 padding-left:max(5px,var(--ah-safe-left,0px),env(safe-area-inset-left,0px),var(--tg-safe-area-inset-left,0px));
 padding-right:max(5px,var(--ah-safe-right,0px),env(safe-area-inset-right,0px),var(--tg-safe-area-inset-right,0px));
}
#tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3 .t-battle-hud-rail button.t-hud-card{background:#142128;border-color:#526269;border-radius:3px}
#tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3 .t-battle-hud-rail .t-obj-chip{border-inline-start-color:#b28f58}
#tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3 .t-battle-hud-rail .t-status:not(.enemy){border-inline-start-color:#79dbe1}
#tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3 .t-battle-hud-rail .t-status.enemy{border-inline-start-color:#d77770}
#tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3 .t-battle-hud-rail .is-expanded{background:#14252b}
#tacticalOpsRoot .t-combat-hud-v3[data-projection] .t-command-cue{border-color:#526269;border-radius:3px}
#tacticalOpsRoot .t-combat-hud-v3[data-projection] .t-command-cue strong{color:var(--hud-decision,#f0c676)}
#tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3 .t-dock:not(.t-defense-compact-dock){background:#0a131a;box-shadow:inset 0 1px #765a3d}
#tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3 .t-dock:not(.t-defense-compact-dock) :is(.t-act,.t-icon-btn,.t-skip){border-color:#53636a;background:#142128;border-radius:3px}
#tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3 .t-dock:not(.t-defense-compact-dock) .t-act[aria-pressed="true"]{border-color:#d7b57b;background:#30281c;color:#f0c676}
#tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3 .t-dock:not(.t-defense-compact-dock) .t-act:disabled{background:#101b21;border-color:#405159;border-style:dashed}
@media(max-width:600px){
 #tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3[data-realtime-defense]:has(>.t-defense-compact-dock) .t-top:not(:has([aria-expanded="true"])){height:calc(52px + var(--t-battle-safe-top))!important;min-height:calc(52px + var(--t-battle-safe-top))!important;max-height:none!important;padding-top:calc(4px + var(--t-battle-safe-top))!important}
 #tacticalOpsRoot .t-shell[data-screen="battle"] .t-combat-hud-v3[data-realtime-defense]:has(>.t-defense-compact-dock) .t-top:not(:has([aria-expanded="true"])) .t-hud-card{height:44px!important;min-height:44px!important;max-height:44px!important}
}
`}</style>:null}
      {squadDefense?.challenge||trainingSession?<style>{`#tacticalOpsRoot .t-battle:is([data-defense-challenge],[data-skill-training]) .t-command-cue{max-height:none;left:6px;right:6px;width:auto;top:4px;padding:2px 6px;gap:0;background:#071622e8;border:1px solid #678494;border-radius:3px}
#tacticalOpsRoot .t-battle:is([data-defense-challenge],[data-skill-training]) .t-command-cue p{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font:400 10px/13px system-ui,sans-serif}
#tacticalOpsRoot .t-battle:is([data-defense-challenge],[data-skill-training]) .t-command-cue small{font:600 10px/12px system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tacticalOpsRoot .t-battle:is([data-defense-challenge],[data-skill-training]) .t-command-cue small:not([aria-label="Next wave incoming lanes"]):not([aria-label="Next wave enemy composition"]){display:none}
@media(max-height:650px){#tacticalOpsRoot .t-battle:is([data-defense-challenge],[data-skill-training]) .t-dock[aria-label="Squad Defense controls"] .t-btn{font-size:10px!important}
#tacticalOpsRoot .t-battle:is([data-defense-challenge],[data-skill-training]) .t-dock[aria-label="Squad Defense controls"]{gap:3px!important;padding-top:4px!important}
#tacticalOpsRoot .t-battle:is([data-defense-challenge],[data-skill-training]) .t-terminal[aria-label="Squad Defense relay"]{width:34px;min-width:34px;max-width:34px;padding:0}
#tacticalOpsRoot .t-battle:is([data-defense-challenge],[data-skill-training]) .t-terminal[aria-label="Squad Defense relay"] img{max-width:32px;height:auto}
#tacticalOpsRoot .t-battle[data-skill-training] .t-dock[aria-label="Squad Defense controls"]{min-height:0;max-height:calc(100dvh - 212px);overflow-y:auto;overscroll-behavior-y:contain}
#tacticalOpsRoot .t-battle[data-skill-training] .t-dock [data-training-skill-preview] svg{width:52px;height:52px}}
`}</style>:null}
      <CounterstrikeSignal/>
      <header className="t-top t-battle-hud-rail" data-last-howl={lastHowl ? "true" : undefined} aria-label="Battle status and mission">
        {!lastHowl ? <ObjectiveChip holdMoveLoss={holdMoveLoss}/> : null}
        <StatusStrip historical={historicalReplay} fieldModel={standardFieldModel} />
        {lastHowl ? <LastHowlHud view={lastHowl} /> : null}
        {!rtMap&&fxV2Mode !== "off" ? <InitiativeStrip /> : null}
      </header>
      <div className="t-field-wrap">
        <div
          className="t-field" ref={tacticalField}
          onClick={(e) => {
            if (squadDefense || busy || e.target !== e.currentTarget) return;
            if (presentation.targeting) useBattleStore.getState().reportTargetingMiss();
            else cancel();
          }}
        >
          {lastHowl
            ? <img className="t-field-art" src={missionBattlefield(getMissionDef("field-relay-recovery")).art} alt="" />
            : !relit ? <img key={fieldArt} className="t-field-art" src={fieldArt} alt="" onLoad={e=>setTacticalArtReady(e.currentTarget.getAttribute("src")===fieldArt?fieldArt:null)} onError={()=>setTacticalArtReady(null)} />
            : <img key={sceneArt} className="t-field-art" src={sceneArt} alt="" onLoad={e=>setTacticalArtReady(e.currentTarget.getAttribute("src")===sceneArt&&!e.currentTarget.dataset.canonicalFallback?sceneArt:null)} onError={e => {
            if (sceneArt !== fieldArt && e.currentTarget.getAttribute("src") === sceneArt) {
              setTacticalArtReady(null);
              e.currentTarget.dataset.canonicalFallback = "true";
              e.currentTarget.src = fieldArt;
            }
          }} />}
          <div className="t-field-grade" />
          <div className="t-vignette" />
          <div className={`t-command-cue${combatMoment ? " t-master-moment-cue" : ""}`} role="status" aria-live="polite" aria-atomic="true">
            <p><strong><span className="t-hud-v3-state" aria-hidden="true" />{squadDefense?(isSetup?"PLACE DEFENDERS":squadDefense.phase==="paused"?"PAUSED":rtMap?"REAL-TIME DEFENSE":"AUTO DEFENSE"):siege&&presentation.mode==="READ"?"DEFEND RELAY":presentation.title}</strong><span>{squadDefense?(isSetup?(squadDefense.training?"Tap a unit, then a tile.":squadDefense.challenge?"Tap a defender, then a tile.":"Tap a highlighted legal cell. Dashed lanes are enemy routes."):ticker||(squadDefense.challenge?"Auto-attacking in range.":"Defenders hold position and attack automatically.")):siege&&presentation.mode==="READ"?"Stop runners before they reach the marked relay. Escorts are optional.":trainingAimCue ?? (presentation.mode === "REACT" ? presentation.detail : targetingFeedback ?? presentation.detail)}</span></p>
            {nextIncoming?<small aria-label="Next wave incoming lanes">{nextIncoming}</small>:null}{isSetup&&squadDefense?.challenge&&nextKinds?<small aria-label="Next wave enemy composition" style={{display:"block"}}>{nextKinds}</small>:null}
            {presentation.mode === "REACT" && targetingFeedback ? <small>{targetingFeedback}</small> : null}
            {focusedUnit ? <small className="t-inspected-relation">
              {focusedUnit.name} · {battleUnitLabel(focusedUnit, focusedUnit.id === presentation.objectiveUnitId).text}
            </small> : null}
            {presentation.mode === "REACT" && presentation.threatenedAllyNames.length
              ? <small className="t-p2-threat-readout">AT RISK · {presentation.threatenedAllyNames.join(" / ")}</small> : null}
            {manualAimScope?<small data-training-aim-cue>{trainingAimPlan?"Tap a different highlighted target to change the plan.":"Tap the same target again to confirm."}</small>:null}
            {presentation.targeting && aimedEffect ? <small>{[aimedEffect.geometry, ...aimedEffect.effects].join(" · ")}</small> : null}
            {presentation.mode === "REACT" && presentation.result ? <small className="t-command-confirmation">{presentation.result}</small> : null}
          </div>
          <div className="t-grid" aria-hidden="true">{planningGrid}</div>
          {courierEscape && courierEscape.route.length>1 ? <svg className="t-courier-open-route" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="One shortest currently free route from the courier to its exit; other routes may exist" data-courier-route-state={courierEscape.state}>
            <polyline points={courierEscape.route.map(cell=>{const p=projectCell(cell.c,cell.r);return `${p.x},${p.y}`}).join(" ")} />
          </svg> : null}
          {lastHowl?.eliteEntries.map(({ c, r }) => {
            const pos = projectCell(c, r);
            return <span key={cellKey(c, r)} className="t-last-howl-entry" aria-hidden="true" style={{ left: `${pos.x}%`, top: `${pos.y}%` }} />;
          })}
          {lastHowl?.reserveEntry ? (() => {
            const pos = projectCell(lastHowl.reserveEntry.c, lastHowl.reserveEntry.r);
            return <span className="t-last-howl-entry is-reserve" aria-label="Hound reinforcement entry" style={{ left: `${pos.x}%`, top: `${pos.y}%` }} />;
          })() : null}
          {moveFrom && moveTo && !presentation.targeting && !busy ? <svg className="t-move-trace" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" onAnimationEnd={clearTrace}>
            <line x1={moveFrom.x} y1={moveFrom.y} x2={moveTo.x} y2={moveTo.y} />
          </svg> : null}
          {/* Purely visual threat projection. SVG uses the same percentage field coordinates as tokens. */}
          {threats.length > 0 ? <svg className="t-threat-tethers" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {threats.map((threat, index) => {
              const enemy = units.find(u => u.id === threat.enemyId && !u.defeated);
              const tiles = threat.impactTiles;
              if (!enemy || !tiles.length) return null;
              const from = projectCell(enemy.c, enemy.r);
              const destination = threat.targetTile ?? (threat.targetUnitId ? units.find(u => u.id === threat.targetUnitId) : null) ??
                { c: tiles.reduce((sum, tile) => sum + tile.c, 0) / tiles.length, r: tiles.reduce((sum, tile) => sum + tile.r, 0) / tiles.length };
              const to = projectCell(destination.c, destination.r);
              if (from.x === to.x && from.y === to.y) return null;
              return <g key={threat.id} className="t-threat-tether" data-threat-index={index + 1}>
                <line className="t-threat-tether-halo" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
                <line className="t-threat-tether-core" x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
                <circle className="t-threat-tether-end" cx={to.x} cy={to.y} r=".35" />
              </g>;
            })}
          </svg> : null}
          {threats.flatMap((threat, index) => threat.impactTiles.map((cell, i) => {
            const pos = projectCell(cell.c, cell.r);
            return <div key={threat.id + ":" + i} className="t-threat-tile t-threat-tile-v2" data-threat-index={index + 1} style={{ left: pos.x + "%", top: pos.y + "%", ...cellTouchStyle(cell.r, GRID_COLS, GRID_ROWS) } as CSSProperties} aria-hidden="true"><i className="t-threat-corner tl" /><i className="t-threat-corner tr" /><i className="t-threat-corner bl" /><i className="t-threat-corner br" /><span>{index + 1}</span></div>;
          }))}
          {presentation.sources.map(source => {
            const unit = units.find(u => u.id === source.id); if (!unit) return null;
            const pos = projectCell(unit.c, unit.r);
            const counter= !historicalReplay && presentation.aimedInterruptTargets.includes(source.id);
            return <span key={source.id} className="t-threat-source" data-counter-target={counter || undefined} style={{left: `${pos.x}%`, top: `${pos.y}%`}} aria-label={`Threat ${source.label}: ${source.name}, ${source.effect}${counter ? ". Can interrupt if control lands" : ""}`}>{source.label}</span>;
          })}
          {objective?.type === "HOLD" && objective.terminal ? Array.from({ length: GRID_COLS * GRID_ROWS }, (_, i) => ({ c: i % GRID_COLS, r: Math.floor(i / GRID_COLS) })).filter((cell) => Math.abs(cell.c - objective.terminal!.c) + Math.abs(cell.r - objective.terminal!.r) <= (objective.radius ?? 0)).map((cell) => {
            const pos = projectCell(cell.c, cell.r);
            const anchor = objective.holderRadius === 0;
            const center = cell.c === objective.terminal!.c && cell.r === objective.terminal!.r;
            return <div key={`hold-${cell.c}-${cell.r}`} className={`t-hold-cell ${anchor ? center ? "is-lockdown-anchor" : "is-contest-zone" : "is-hold-area"}${center ? " is-hold-center" : ""}`} style={{ left: `${pos.x}%`, top: `${pos.y}%` }} aria-label={anchor ? center ? "Required relay holder tile" : "Enemy contest area" : "Hold area"}>{!center ? "" : objective.relayRoute ? `R${Math.min(objective.progress + 1, objective.duration)}` : "HOLD"}</div>;
          }) : null}
          {objective?.type === "HOLD" && objective.relayPressure?.flank ? (() => {
            const { tile, activeRound } = objective.relayPressure.flank;
            const pos = projectCell(tile.c, tile.r);
            return <div className="t-hold-cell is-lockdown-anchor is-hold-center" style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              aria-label={`Flank relay, required from round ${activeRound}`}>FLANK</div>;
          })() : null}
          {deadMarker?(()=>{
            const pos=projectCell(deadMarker.c,deadMarker.r);
            const label=deadAir?.phase==="inspect"?"TERMINAL":deadAir?.phase==="pickup"?"KEY":"EXTRACTION";
            return <div className="t-terminal" style={{left:`${pos.x}%`,top:`${pos.y}%`}} role="img" aria-label={`Mission objective: ${label.toLowerCase()}`}><img className="t-objective-marker-art" src={PRESENTATION.signalRecovery} alt=""/><span>{label}</span></div>;
          })():null}
          {!squadDefense&&!deadAir&&objective?.type === "RECOVER" ? (() => {
            const pos = projectCell(objective.terminal.c, objective.terminal.r);
            return <div className={`t-terminal ${objective.completed ? "complete" : ""}`} style={{ left: `${pos.x}%`, top: `${pos.y}%` }} role="img" aria-label="Mission objective: relay terminal"><img className="t-objective-marker-art" src={PRESENTATION.signalRecovery} alt="" /><span>RELAY</span><small>{objective.completed ? "RECOVERED" : "RECOVER"}</small></div>;
          })() : null}
          {objective?.type === "INTERCEPT" ? (() => {
            const pos = projectCell(objective.exit.c, objective.exit.r);
            if(siege)return <div className="t-terminal" style={{left:`${pos.x}%`,top:`${pos.y}%`}} role="img" aria-label="Defend relay"><img className="t-objective-marker-art" src={PRESENTATION.signalRecovery} alt=""/><span>RELAY</span><small>{siege.integrity}/2</small></div>;
            return <div className="t-terminal is-courier-exit" data-courier-route-state={courierEscape?.state} style={{ left: `${pos.x}%`, top: `${pos.y}%` }} role="img" aria-label={`Mission objective: courier escape exit${courierEscape ? ". " + courierEscape.summary : ""}`}><LogOut aria-hidden="true" /><span>EXIT</span></div>;
          })() : null}
          {siege?.nextEntry?(()=>{
            const pos=projectCell(siege.nextEntry.c,siege.nextEntry.r);
            return <div className="t-reinforcement-marker" style={{left:`${pos.x}%`,top:`${pos.y}%`}}><img className="t-objective-marker-art" src={PRESENTATION.reinforcementWarning} alt=""/><span>INCOMING</span><small>ROUND {siege.nextRound}</small></div>;
          })():null}
          {reinforcement?.telegraphed && !reinforcement.spawned ? (() => {
            const pos = projectCell(reinforcement.spawn.c, reinforcement.spawn.r);
            return <div className="t-reinforcement-marker" style={{ left: `${pos.x}%`, top: `${pos.y}%` }}><img className="t-objective-marker-art" src={PRESENTATION.reinforcementWarning} alt="" /><span>HOUND INCOMING!</span><small>ROUND {reinforcement.triggerRound}</small></div>;
          })() : null}
          {squadDefense?<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="Authored incoming enemy lanes" style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none",zIndex:3}}>
            {laneLines.map(({lane,points})=><polyline key={lane} points={points} fill="none" stroke="#ff9a55" strokeWidth="0.45" strokeDasharray="1.2 0.8" opacity=".8"/>)}
            {rtMap?laneLines.map(({lane,entry})=><g key={lane+"-entry"} opacity={nextLanes.includes(lane)?1:.55}><circle cx={entry.x} cy={entry.y} r={1.25} fill="#ffb479" stroke="#2a1820" strokeWidth=".35"/><text x={entry.x-2} y={entry.y-1.1} fill="#ffe4c9" fontSize="2.4" textAnchor="end">{lane.slice(0,1).toUpperCase()}</text></g>):null}
          </svg>:null}
          {squadDefense?(()=>{const pos=projectCell(defenseMap.relay.c,defenseMap.relay.r);return <div className="t-terminal" style={{left:`${pos.x}%`,top:`${pos.y}%`}} role="img" aria-label="Squad Defense relay"><img className="t-objective-marker-art" src={PRESENTATION.signalRecovery} alt=""/><span>RELAY</span><small>{squadDefense.view?.integrity??defenseMap.integrity}/{defenseMap.integrity}</small></div>})():null}
          {trainingAimPlan?<svg data-training-aim={aimedSkill?.id} data-training-aim-anchor={trainingAimPlan.anchor.id} data-training-aim-count={trainingAimPlan.targets.length}
            viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false" style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none",zIndex:19}}>
            {trainingAimPlan.cells.map(cell=>{const pos=projectCell(cell.c,cell.r),w=76/Math.max(1,gridCols-1)*.74,h=58/Math.max(1,gridRows-1)*.74;
              return <rect key={cellKey(cell.c,cell.r)} data-training-aim-cell={cellKey(cell.c,cell.r)} x={pos.x-w/2} y={pos.y-h/2} width={w} height={h} rx=".45" fill={trainingAimPlan.support?"#69dcb9":"#f8ca74"} fillOpacity=".19" stroke={trainingAimPlan.support?"#92f8c8":"#ffd89f"} strokeWidth=".25" />;})}
            {trainingAimPlan.chain&&trainingAimPlan.targets.length>1?<polyline points={trainingAimPlan.targets.map(target=>{const p=projectCell(target.c,target.r);return p.x+","+p.y;}).join(" ")} fill="none" stroke="#e5acff" strokeWidth=".5" strokeDasharray="1.5 .8"/>:null}
            {trainingAimPlan.targets.map((target,i)=>{const pos=projectCell(target.c,target.r),anchor=target.id===trainingAimPlan.anchor.id;
              return <g key={target.id} data-training-aim-target={target.id} data-training-aim-hop={trainingAimPlan.chain||aimedSkill?.geometry?.shape==="line"?i+1:undefined}>
                <circle cx={pos.x} cy={pos.y} r={anchor?3:2.55} fill="none" stroke={anchor?"#fff":trainingAimPlan.support?"#92f8c8":"#ffd89f"} strokeWidth=".6" strokeDasharray={anchor?undefined:"1.2 .6"}/>
                {trainingAimPlan.chain||aimedSkill?.geometry?.shape==="line"?<text x={pos.x+2.6} y={pos.y-2.35} fontSize="2.7" fill="#fff" stroke="#28172d" strokeWidth=".18" paintOrder="stroke">{i+1}</text>:null}
              </g>;})}
          </svg>:null}
          {isSetup&&squadCoverageVisible&&wholeCoverage?<svg data-defense-squad-overlay viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none",zIndex:3}}>
            {wholeCoverage.cells.map(cell=>{const pos=projectCell(cell.c,cell.r);return <circle key={cellKey(cell.c,cell.r)} data-defense-squad-cell cx={pos.x} cy={pos.y} r={1.15} fill="#c5a3ff" stroke="#43296d" strokeWidth=".35"/>})}
          </svg>:null}
          {!squadCoverageVisible&&defensePreviewCells.map(cell=>{const pos=projectCell(cell.c,cell.r);const tone=coverage?.support?"#88efb8":cell.effect?"#ff8585":"#ffcf65";return <span key={cellKey(cell.c,cell.r)} data-defense-coverage={cell.coverage?(coverage?.support?"support":"attack"):undefined} data-defense-aim={cell.aim||undefined} data-defense-effect={cell.effect||undefined} aria-hidden="true" style={{position:"absolute",left:`${pos.x}%`,top:`${pos.y}%`,transform:"translate(-50%,-50%)",width:rtMap?`${90/(gridCols-1)*.74}%`:"6%",height:rtMap?`${65/(gridRows-1)*.74}%`:"5%",boxSizing:"border-box",background:cell.effect?(coverage?.support?"#4de89f48":"#f35d6548"):"transparent",border:`1px ${cell.aim?"dashed":"solid"} ${tone}`,pointerEvents:"none",zIndex:4,borderRadius:3}}/>})}
          {isSetup?legalDefenseCells.map(p=>{const pos=projectCell(p.c,p.r);return <button key={cellKey(p.c,p.r)} className="t-cell move" data-defense-deploy="true" type="button" aria-label={`Deploy ${selectedDefender?.name} at ${p.c},${p.r}`} style={{left:`${pos.x}%`,top:`${pos.y}%`,...(rtMap?realtimeTouchStyle(rtMap):cellTouchStyle(p.r,GRID_COLS,GRID_ROWS))} as CSSProperties} onClick={e=>{e.stopPropagation();useBattleStore.getState().placeDefenseUnit(p.c,p.r);}}/>}):null}
          {!rtMap&&Array.from({ length: GRID_COLS * GRID_ROWS }, (_, i) => {
            const c = i % GRID_COLS;
            const r = Math.floor(i / GRID_COLS);
            const key = cellKey(c, r);
            if (squadDefense || !presentation.interactive || !moves.has(key)) return null;
            const pos = projectCell(c, r);
            const holdReset = holdMoveWarnings.get(key);
            return (
              <button
                key={key}
                type="button"
                className="t-cell move"
                data-threatened={presentation.danger.has(key) || undefined}
                data-hold-reset={holdReset || undefined}
                style={{ left: `${pos.x}%`, top: `${pos.y}%`, ...cellTouchStyle(r, GRID_COLS, GRID_ROWS) } as CSSProperties}
                aria-label={`Move to ${c},${r}${presentation.danger.has(key) ? ". Threatened cell" : ""}${holdReset ? `. Resets ${holdReset} HOLD progress` : ""}`}
                onClick={(e) => {
                  e.stopPropagation();
                  unlockAudio();
                  selectCell(c, r);
                }}
              >{holdReset ? <span className="t-hold-loss-label" aria-hidden="true">−{holdReset}</span> : null}</button>
            );
          })}
          {units
            .slice()
            .sort((a, b) => a.r - b.r || a.c - b.c)
            .map((u) => {
              const confirmedCast = busy || rtMap ? combatFx.find(f=>f.actorId===u.id && (["cnc_thrust","cnc_lunge","cnc_pressure","cnc_interrupt","shadow_mend","shadow_pack_def_only","shadow_pack_heal_def","shadow_pack_guard"].includes(f.name))) : undefined;
              const actionFx = busy || rtMap ? combatFx.find(f => f.actorId === u.id &&
                (f.terminal || (f.targetId && f.targetId !== u.id))) : undefined;
              const facingTarget = enemyScene?.actorId === u.id ? enemyScene.to
                : actionFx?.terminal ?? units.find(target => target.id === actionFx?.targetId);
              const enemyFacing = enemyScene?.actorId === u.id
                ? facingToward(enemyScene.from, enemyScene.to, "front") : "front";
              const enemyAction = enemyScene?.actorId === u.id ? enemyScene : null;
              const confirmedEnemyContact = !!enemyAction?.targetId && impactId === enemyAction.targetId;
              const rangedPose = enemyAction?.style === "ranged" && (!unifiedHound || confirmedEnemyContact)
                ? houndAttackPose(u, enemyScene.style, enemyFacing) : null;
              const hitFx = impactId === u.id ? combatFx.find(fx => fx.targetId === u.id && fx.from) : undefined;
              const mendFx = lastActionSkillId==="u03-mend" && confirmedCast?.name==="shadow_mend" && confirmedCast.targetId && confirmedCast.targetId!==u.id
                && combatFx.filter(f=>f.actorId===u.id&&f.name==="shadow_mend").length===1 ? confirmedCast : null;
              const mendTarget=mendFx?units.find(target=>target.id===mendFx.targetId):undefined;
              const hitFrom = impactId === u.id ? hitFx?.from ?? (enemyScene?.to.c === u.c && enemyScene?.to.r === u.r ? enemyScene.from : undefined) : undefined;
              return (
                <Token
                  key={u.id}
                  unit={u}
                  realtimeGrid={rtMap} realtimePosition={rtView?.positions[u.id]} realtimePaused={squadDefense?.phase==="paused"}
                  focusTargetAvailable={rtView?.command?.availableIds.includes(u.id)} focusTargetSelected={rtView?.command?.targetId===u.id}
                  presence={bodyPresence.get(u.id)}
                  raisedCaption={raisedCaptions.has(u.id)} captionNudge={enemyCaptionNudge(u,captionActive)} relit={relit} hybrid={hybrid} breathe={standardHybrid&&!v3Animated&&!busy}
                  selected={isSetup||rtMap?u.id===squadDefense?.selected:u.id === activeId}
                  threatened={presentation.threatenedAllyIds.includes(u.id)}
                  validTarget={presentation.targetIds.includes(u.id)}
                  targeting={presentation.targeting}
                  onTargetAnchor={manualAimScope?selectManualAnchor:undefined}
                  attacking={u.id === attackingId || enemyScene?.actorId === u.id || (!!rtMap&&combatFx.some(fx=>fx.actorId===u.id))}
                  hitReacting={u.id === impactId && impactKey > 0}
                  shownHp={displayHp[u.id]}
                  travelGhost={travelActors.has(u.id)}
                  hitFrom={hitFrom}
                  attackPose={rangedPose}
                  attackPoseMirrored={!!rangedPose && enemyFacing === "left"}
                  battleSkin={!historicalReplay && !siege && (!squadDefense||!!squadDefense.personal&&squadDefense.personal.identity.equippedBattleSkinKey!=="default") && isPlayerVisualSlot(u) ? equippedArt : null}
                  playerBodyFallback={isPlayerVisualSlot(u)?ownedFallback:undefined}
                  unifiedHound={unifiedHound}
                  houndAttack={enemyAction?.style}
                  confirmedPulse={!!enemyAction?.houndPulse && !!enemyAction.contactReleased}
                  confirmedCast={confirmedCast?.name}
                  allyFactory={standardHybrid&&!historicalReplay&&!v3Animated}
                  allyMendTarget={mendTarget}
                  allyMendBeat={mendTarget?(pendingContactFxId?"windup":"contact"):undefined}
                  impactKey={impactKey}
                  traversal={!v3Animated&&presentationMotion.traversals[u.id]?.runId===presentationRun?presentationMotion.traversals[u.id]:undefined}
                  rc4Reaction={rc4?.phase === "contact" && rc4.targetId === u.id && impactId === u.id && !(isPlayerVisualSlot(u)&&ownedFallback) ? rc4 : null}
                  inspecting={u.id === inspectId}
                  signalCarrier={u.id === signalCarrierId}
                  missionTarget={u.id === presentation.objectiveUnitId}
                  interceptTarget={siege?false:objective?.type === "INTERCEPT" && u.id === objective.targetId}
                  siegeRunner={!!siege&&siege.activeRunners.includes(u.id)||!!squadDefense&&u.defId==="signal-courier"}
                  arriving={!!reinforcement?.spawned && u.id === reinforcement.spawn.id}
                  facingTarget={facingTarget}
                  idleTarget={idleTargets.get(u.id)}
                />
              );
            })}
          {enemyScene && (() => {
            const from=projectCell(enemyScene.from.c,enemyScene.from.r),to=projectCell(enemyScene.to.c,enemyScene.to.r);
            const actor=units.find(u=>u.id===enemyScene.actorId);
            const facing=facingToward(enemyScene.from,enemyScene.to,"front");
            const pose=actor ? houndAttackPose(actor,enemyScene.style,facing) : null;
            const newHound = unifiedHound && !!actor && !!houndView(actor,facing);
            const authoredStrike = houndFactoryScene;
            const contact=actor && ["melee","heavy"].includes(enemyScene.style) ? meleeContactPosition(actor,enemyScene.from,enemyScene.to,bodyPresence.get(actor.id)) : {x:to.x+"%",y:to.y+"%"};
            const style={"--enemy-x":from.x+"%","--enemy-y":from.y+"%","--enemy-target-x":contact.x,"--enemy-target-y":contact.y,"--enemy-duration":enemyScene.durationMs+"ms"} as CSSProperties;
            return <div className={`t-hostile-scene t-hostile-${enemyScene.style}`} key={enemyScene.id} style={style} aria-hidden="true">
              {["melee","heavy"].includes(enemyScene.style)&&actor?<MotionActor
                key={enemyScene.id} unit={actor} presence={bodyPresence.get(actor.id)} relit={relit}
                className={`t-motion-actor t-motion-${roleClass(actor) || "hound"}${pose && !newHound ? ` t-enemy-attack-pose t-enemy-attack-${actor.archetype?.toLowerCase()}` : ""}`}
                sheet={authoredStrike ?? (actor.archetype === "SKIRMISHER" && (facing === "left" || facing === "right") ? "skirmisher" : undefined)}
                phase={enemyScene.style === "heavy" ? 49 : 42}
                contactPose={newHound ? pose ?? undefined : undefined}
                contactPoseMirrored={facing === "left"}
                contactPoseScale={actor.archetype === "BULWARK" ? UNIT_VISUAL.poseWidth.bulwark : UNIT_VISUAL.poseWidth.skirmisher}
                sourceArchetype={newHound ? actor.archetype : undefined}
                contact={impactId === enemyScene.targetId}
                src={actor.archetype === "SKIRMISHER" || newHound ? houndView(actor,facing,newHound) || actor.sprite : pose || houndView(actor,facing,newHound) || actor.attackSprite || actor.sprite}
                fallback={houndView(actor,facing,newHound) || actor.attackSprite || actor.sprite}
                mirrored={!!(authoredStrike || (!newHound && pose) || actor.archetype === "SKIRMISHER") && facing === "left"}
                poseScale={!newHound && pose ? actor.archetype === "BULWARK" ? UNIT_VISUAL.poseWidth.bulwark : UNIT_VISUAL.poseWidth.skirmisher : 1}
              />:<svg viewBox="0 0 100 100" preserveAspectRatio="none"><line x1={from.x} y1={from.y} x2={to.x} y2={to.y}/></svg>}
            </div>;
          })()}
          {!historicalReplay?combatFx.map(effect=>effect.trainingCue&&(!!rtMap||pendingContactFxId!==combatFx[0]?.id)?<TrainingCombatCue key={"training-"+effect.id} effect={effect} units={units} project={projectCell} positions={rtView?.positions}/>:null):null}
          {castFx.map(effect => {
            const caster = units.find(unit => unit.id === effect.actorId);
            if (!caster || !effect.from) return null;
            const origin = projectCell(effect.from.c, effect.from.r);
            return <div key={`cast-${effect.id}`} className={`t-skill-cast fx-affinity-${affinityFor(caster)}`} data-cast-name={effect.name} data-living-physical={combatFxTravelKind(effect.name)!=="none"||undefined}
              style={{ left: `${origin.x}%`, top: `${origin.y}%`, "--cast-ms": `${effect.durationMs}ms` } as CSSProperties}
              aria-hidden="true"><i className="t-skill-cast-core"/><i className="t-skill-cast-ring"/></div>;
          })}
          {presentation.primaryFx.map(effect=>{
            const performer=effect.actorId ? units.find(u=>u.id===effect.actorId) : null;
            const receiver=effect.terminal || units.find(u=>u.id===effect.targetId);
            if(!performer || !effect.from || !receiver || (effect.from.c===receiver.c && effect.from.r===receiver.r))return null;
            const from=projectCell(effect.from.c,effect.from.r),to=projectUnit(receiver);
            const travelKind=combatFxTravelKind(effect.name);
            if(travelKind==="none"||rtMap&&travelKind==="dash")return null;
            const ranged=travelKind==="beam";
            const performerFallback=isPlayerVisualSlot(performer)?ownedFallback:undefined;
            const skinnedAttack = equippedArt && isPlayerVisualSlot(performer) &&
              (effect.name === "alpha_strike" || effect.name === "alpha_rend");
            const contact=ranged || rtMap ? {x:to.x+"%",y:to.y+"%"} : meleeContactPosition(performer,effect.from,receiver,bodyPresence.get(performer.id));
            const dx=to.x-from.x,dy=(to.y-from.y)*1.35, length=Math.hypot(dx,dy)||1;
            return <div key={"travel-"+effect.id} className={`t-choreo-travel ${ranged?"ranged":"melee"}`} data-living-skill={effect.name}
              style={{"--from-x":from.x+"%","--from-y":from.y+"%","--to-x":contact.x,"--to-y":contact.y, "--travel-ms":effect.durationMs+"ms", "--approach-x":dx/length, "--approach-y":dy/length} as CSSProperties} aria-hidden="true">
              {ranged?<svg className="t-choreo-line t-living-directional" viewBox="0 0 100 100" preserveAspectRatio="none">
                <line className="t-living-ray-tail" x1={from.x} y1={from.y} x2={to.x} y2={to.y} pathLength="100"/>
                <line className="t-living-ray-head" x1={from.x} y1={from.y} x2={to.x} y2={to.y} pathLength="100"/>
                </svg>:
                skinnedAttack && equippedArt ? <SkinnedActor skin={equippedArt} className="t-choreo-actor" direction={facingToward(effect.from, receiver, "front")}
                  hybrid={hybrid} pose={effect.name === "alpha_rend" ? "rend" : "strike"} duration={effect.durationMs}
                  beat={pendingContactFxId === combatFx[0]?.id ? "windup" : "contact"} style={{...unitVisualStyle(performer, 1.23, bodyPresence.get(performer.id)), ...(hybrid?{"--hybrid-skin-scale":hybridSkinScale(bodyPresence.get(performer.id)??0)}:{})} as CSSProperties} />
                : rc4 && rc4.actorId === performer.id && rc4.targetId === effect.targetId &&
                  effect.name === rc4.attacker.replace("-", "_") && !performerFallback && allowDirectional(performer,identity)
                ? <RC4Atlas active={rc4} clip={rc4.attacker} direction={rc4.attackerFacing} className="t-choreo-actor"
                    style={{...unitVisualStyle(performer,1.65,bodyPresence.get(performer.id)),transform:rc4GroundTransform,transformOrigin:rc4GroundOrigin}} />
                : <MotionActor unit={performer} presence={bodyPresence.get(performer.id)} relit={relit} className={`t-choreo-actor t-motion-actor t-motion-${roleClass(performer) || "ally"}`}
                  sheet={!performerFallback && effect.name === "alpha_strike" && allowDirectional(performer,identity) && ["left","right"].includes(facingToward(effect.from,receiver,"front")) ? "alpha" : undefined}
                  mirrored={(effect.name === "alpha_strike" && allowDirectional(performer,identity)
                    || performer.sprite==="/images/tactical_ops/ally03.png" || performer.role==="companion") &&
                    facingToward(effect.from,receiver,"front") === "left"}
                  src={performerFallback?.[0] ?? (allowDirectional(performer,identity) ? alphaView(facingToward(effect.from,receiver,"front")) : houndView(performer,facingToward(effect.from,receiver,"front")) || performer.attackSprite || performer.sprite)}
                  companionContact={effect.name==="pet_bite" ? facingToward(effect.from,receiver,"front") : undefined}
                  fallback={performerFallback?(performerFallback[1]??NEUTRAL_IDENTITY_ART):performer.attackSprite || performer.sprite}
                  fallback2={performerFallback?NEUTRAL_IDENTITY_ART:undefined} />}
            </div>;
          })}
          {presentation.primaryFx.map(effect=>{
            const traveling = combatFxTravelKind(effect.name) !== "none";
            if (traveling && pendingContactFxId === combatFx[0]?.id) return null;
            // Travel keeps its original budget; the target atlas uses the time left after contact.
            const impactDuration = traveling && !rtMap ? effect.durationMs - combatFxContactMs(combatFx) : effect.durationMs;
            if(effect.confirmedCueSibling)return null;
            const cue=effect.confirmedCue;
            // Keep the shipped Howl renderer and fallback; the confirmed crescent is Standard-only.
            if(cue?.kind==="howl")return <ConfirmedSkillFx key={effect.id} cue={cue} units={units} project={projectCell} positions={rtView?.positions} ms={impactDuration} premiumHowl lunarSignature={!historicalReplay}/>;
            // Low-motion/low-bandwidth modes keep the shipped lightweight cue,
            // rather than substituting a heavier legacy contact sheet.
            if(!mayLoadLivingAtlas()&&(cue?.kind==="pack"||cue?.kind==="suppression"))
              return <ConfirmedSkillFx key={effect.id} cue={cue} units={units} project={projectCell} positions={rtView?.positions} ms={impactDuration}/>;
            const marks=cue&&<ConfirmedSkillFx cue={cue} units={units} project={projectCell} positions={rtView?.positions} ms={impactDuration} marksOnly/>;
            // One authored contact atlas per confirmed target. Marks/threads
            // remain independent, but no competing decorative impact layer.
            return <Fragment key={effect.id}>{marks}{livingImpactAtlases(effect).flatMap(impact=>{
              const anchor=impact.terminal||units.find(u=>u.id===impact.targetId);
              if(!anchor)return [];
              const pos=projectUnit(anchor);
              const origin=effect.from ? projectCell(effect.from.c,effect.from.r) : pos;
              const facing=directionalLivingAtlas(impact.name)
                ? Math.atan2((pos.y-origin.y)*1.35, pos.x-origin.x)*180/Math.PI : 0;
              return [<div key={impact.name+":"+impact.targetId} className={`t-sprite-fx ${impact.name==="alpha_howl"?"fx-area fx-support":""} ${combatFxVisualClasses(impact.name)}`}
                data-living-atlas={impact.name} data-receiver-role={"role" in anchor?anchor.role:undefined} data-anchor={impact.targetId} style={{left:pos.x+"%",top:pos.y+"%","--living-atlas-facing":facing+"deg"} as CSSProperties} aria-hidden="true">
                <div className="t-sprite-fx-clip" style={{animationDuration:impactDuration+"ms"}}>
                  <img className="t-sprite-fx-sheet" alt="" draggable={false}
                    src={(premiumLivingAtlas(impact.name)&&mayLoadLivingAtlas()?LIVING_FX_ROOT:FX_ROOT)+impact.name+".webp"}
                    style={{animationDuration:impactDuration+"ms"}} onError={e=>{
                      const image=e.currentTarget, fallback=FX_ROOT+impact.name+".webp";
                      if(image.getAttribute("src")!==fallback){image.closest(".t-sprite-fx")?.setAttribute("data-atlas-fallback","true");image.src=fallback;}
                      else image.hidden=true;
                    }}/>
                </div>
              </div>];
            })}</Fragment>;
          })}
          {combatMoment && presentation.showFallbackMasterFx && (() => {
            const target = units.find(u => u.id === combatMoment.targetId);
            if (!target) return null;
            const pos = projectCell(target.c, target.r);
            return <div key={combatMoment.id} className={`t-master-fx fx-affinity-${combatMoment.affinity} fx-tier-${combatMoment.tier} fx-mode-${combatMoment.mode}`} style={{ left: `${pos.x}%`, top: `${pos.y}%` }} aria-hidden="true">
              <i className="t-master-fx-ring" /><i className="t-master-fx-core" />
            </div>;
          })()}
          {combatMoment && combatMoment.tier !== "base" && (() => {
            // A confirmed mastery/rank consequence appears *after* contact.
            const target = units.find(unit => unit.id === combatMoment.targetId);
            if (!target) return null;
            const pos = projectCell(target.c, target.r);
            return <div key={`mastery-${combatMoment.id}`} className={`t-skill-mastery-impact fx-affinity-${combatMoment.affinity} fx-tier-${combatMoment.tier} fx-mode-${combatMoment.mode}`}
              style={{left:`${pos.x}%`,top:`${pos.y}%`}} aria-hidden="true"><i/><i/></div>;
          })()}
          {consequences.map(item=>{
            const u=units.find(u=>u.id===item.unitId);
            if(!u)return null;
            const pos=projectUnit(u);
            return <div key={item.id} className={`t-consequence t-consequence-${item.kind}`}
              style={{left:`clamp(82px, ${pos.x}%, calc(100% - 82px))`,top:`clamp(24px, ${pos.y-14}%, calc(100% - 32px))`}} aria-hidden="true">{item.label}</div>;
          })}
          {floats.map((f) => {
            const u = units.find((x) => x.id === f.unitId);
            if (!u) return null;
            const pos = projectUnit(u);
            return (
              <div key={f.id} className={`t-float ${f.kind}`} style={{ left: `${pos.x}%`, top: `${pos.y - 6}%` }}>
                {f.text}
                {f.defeatText && <strong className="t-defeat-cue">{f.defeatText}</strong>}
              </div>
            );
          })}
          {!squadDefense&&presentation.targeting && presentation.targetIds.length ? <div className="t-target-assist" role="group" aria-label="Large legal target buttons">
            {presentation.targetIds.map(id => {
              const unit = units.find(u => u.id === id)!;
              const relation = battleUnitLabel(unit, id === presentation.objectiveUnitId);
              const counter = !historicalReplay && presentation.aimedInterruptTargets.includes(id);
              return <button key={id} type="button" data-counter-target={counter || undefined} data-training-anchor-id={manualAimScope?id:undefined}
                aria-label={`${unit.name}. ${relation.text}. Legal target. ${unit.hp}/${unit.maxHp} HP.${counter ? " Can interrupt if control lands." : ""}${manualAimScope&&trainingAimPlan?.anchor.id===id?" Preview selected. Tap again to cast.":""}`}
                aria-pressed={manualAimScope?trainingAimPlan?.anchor.id===id:undefined}
                onClick={e => { e.stopPropagation(); unlockAudio(); selectManualAnchor(id); }}>
                {counter ? <Radio aria-hidden="true"/> : <OwnershipGlyph kind={relation.kind}/>}
                <span>{unit.name}<small>{relation.short}{id === presentation.objectiveUnitId ? " · Goal" : ""} · {unit.hp}/{unit.maxHp}</small></span>
              </button>;
            })}
          </div> : null}
          {accent?.confirmedBeat&&accentTarget ? <ConfirmedBeatFx key={accent.id} beat={accent.confirmedBeat}
            x={accentTarget.x} y={accentTarget.y} angle={accentAngle}/> : null}
          {feelDamage&&(historicalReplay||!feelDamage.confirmedBeat)&&impactPos ? <ConfirmedHitAccent key={feelDamage.id} x={impactPos.x} y={impactPos.y-4}
            angle={feelAngle} kind={lastActionSkillId==="alpha-strike"?"strike":lastActionSkillId==="alpha-rend"?"rend":"enemy"}
            finisher={!!feelDamage.defeatText} /> : null}
          {impactPos && presentation.showFallbackImpact ? (
            <div
              key={impactKey}
              className={`t-impact t-impact-${impactPresentation?.effectClass || "damage"}`}
              style={{ left: `${impactPos.x}%`, top: `${impactPos.y - 4}%` }}
            />
          ) : null}
        </div>
      </div>
      {deadAir&&deadAttempt?.mode==="CANONICAL"&&deadAir.phase!=="extracted"?<CampaignTransmission variant="field"
        id={`DEAD-AIR:${deadAttempt.runId}:${deadAir.phase}`}
        title={deadAir.phase==="inspect"?"Approach transmission":deadAir.phase==="pickup"?"Terminal transmission":"Extraction transmission"}
        lines={deadAir.phase==="inspect"?C11_LINES[deadAttempt.planId==="direct-approach"?"DA-01D":"DA-01S"]:
          deadAir.phase==="pickup"?[...C11_LINES["DA-03"],...C11_LINES["DA-04"]]:
          [...C11_LINES["DA-05"],...C11_LINES[deadAttempt.planId==="direct-approach"?"DA-05D":"DA-05S"]]}/>:null}
      <OriginHoldTransmission />
      <div className="t-action-feedback" role="status" aria-live="polite" aria-atomic="true">
        {busy ? "Resolving action…" : presentation.targeting ? null
          : ticker && /not accepted|not confirmed|unavailable|cancelled|not legal|cannot act|not available|cooling down|Choose a highlighted|rejected/i.test(ticker) ? ticker : null}
      </div>
      {squadDefense?<DefenseSquadDock session={squadDefense} coverage={coverage} wholeCoverage={wholeCoverage} squadCoverageVisible={squadCoverageVisible} toggleSquadCoverage={()=>setSquadCoverageVisible(v=>!v)} fieldModel={standardFieldModel}/>:<footer className={`t-dock${objective?.type === "RECOVER" && !objective.completed ? " has-recovery" : ""}`} aria-label="Command dock">
        <button
          type="button"
          className="t-icon-btn"
          aria-label={presentation.targeting ? "Cancel targeting" : muted ? "Unmute" : "Mute"}
          onClick={() => {
            if (presentation.targeting) { cancel(); return; }
            const next = !isMuted();
            persistMute(next);
            toggleMute();
            unlockAudio();
            if (!next) sfx("ui");
          }}
        >
          {presentation.targeting ? <span className="t-cancel-label">×<small>CANCEL</small></span> : muted ? <VolumeX className="t-ico" /> : <Volume2 className="t-ico" />}
        </button>
        <SkillHud historicalReplay={historicalReplay} actionStates={presentation.actions} counters={historicalReplay ? new Map() : presentation.interruptActions} usedSkillId={busy && actor?.hasActed && attackingId === actor.id ? lastActionSkillId : null} />
        <button
          type="button"
          className="t-btn t-skip"
          disabled={!allyTurn}
          title={busy ? "Waiting for confirmed action" : allyTurn ? "Skip active ally turn" : "Skip unavailable during enemy or pending turn"}
          onClick={() => {
            unlockAudio();
            skipTurn();
          }}
        >
          <ActionArt src={tacticalActionImageForCommand("skip")} fallback="skip" />
          Skip
        </button>
      </footer>}
    </div>
    </Profiler>
  );
}
