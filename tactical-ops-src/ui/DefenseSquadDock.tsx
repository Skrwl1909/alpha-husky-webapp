import {CanonicalUnitPortrait} from "./PlayerIdentity";
import type {PlayerIdentity} from "../host/identity";
import {memo,useMemo,useState} from "react";
import {ChevronDown,ChevronUp,Crosshair,PawPrint,Shield,UserRound} from "lucide-react";
import type {CombatUnit,SkillDef,UnitDef} from "../combat/types";
import type {DefenseCoverage} from "../combat/squadDefense";
import {unitSkills} from "../combat/skills";
import {skillNeedsTargetPick} from "../combat/targeting";
import {relaySiegePracticeEnabled} from "../combat/relaySiegePractice";
import {rtThrustSkill} from "../combat/rtThrustPolicy";
import {SPATIAL_TRAINING_MAP_ID,SPATIAL_PRECISION_TRAINING_MAP_ID} from "../data/spatialTrainingMap";
import {trainingVariantsFor} from "../data/trainingSkillVariants";
import {defenseFocusAvailable,defenseTrainingMapAvailable,defensePrecisionTrainingMapAvailable,defenseTrainingMapBlocked,skillTrainingEnabled,useBattleStore,type SquadDefenseSession} from "../store/battleStore";
import {tacticalActionImageForSkill} from "./tacticalActionIcons";
import {TrainingSkillPreview} from "./TrainingSkillPreview";
import {unlockAudio} from "../audio";

export function squadRoleLabel(unit:Pick<UnitDef,"defId"|"role">,petRole?:string|null){
  return unit.defId==="alpha"?"Leader":unit.defId==="ally-02"?"Pressure":unit.defId==="ally-03"?"Support":
    unit.role==="companion"?(petRole?petRole[0].toUpperCase()+petRole.slice(1):"Companion"):unit.role;
}
export function defenseAimLabel(skill:SkillDef){
  if(!skillNeedsTargetPick(skill))return "Self";
  return (skill.minRange===skill.maxRange?skill.maxRange:skill.minRange+"–"+skill.maxRange)+" tiles"+(skill.rtThrustReach?" · tapered":"");
}
export function defenseEffectLabel(skill:SkillDef){
  const geometry=skill.geometry;
  if(geometry?.shape==="line")return "Line · "+geometry.length+" tiles";
  if(geometry?.shape==="cone")return "Cone · "+geometry.length+" tiles";
  if(geometry?.shape==="chain")return "Chain ≤"+geometry.maxTargets+(skill.targetType==="ALLY_SINGLE"?" wounded allies":" enemies")+" · hop ≤"+geometry.hopRange;
  if(geometry?.shape==="radius")return "Radius "+skill.radius+" · "+(geometry.team==="ally"?"allies":"enemies");
  if(skill.targetType==="AREA_RADIUS")return "Radius "+skill.radius+" · enemies";
  if(skill.targetType==="ALLY_AOE"||skill.targetType==="ENEMY_AOE")return "Radius "+skill.radius+" · "+(skill.targetType==="ALLY_AOE"?"allies":"enemies");
  if(skill.effects.some(e=>e.status==="PACK_GUARDIAN"))return "One ally · next hit";
  if(skill.targetType==="SELF")return "Self";
  return "Single target (1 per cast)";
}
const cssText=`
#tacticalOpsRoot .sd-map-legend{display:flex;align-items:center;justify-content:space-between;gap:3px;color:#d7e6eb;font:600 10px/13px system-ui,sans-serif}
#tacticalOpsRoot .sd-map-legend span{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
#tacticalOpsRoot .sd-map-legend i{display:inline-block;width:10px;height:10px;box-sizing:border-box}
#tacticalOpsRoot .sd-deploy-key{border:1px solid #8edcff;transform:rotate(45deg);width:7px!important;height:7px!important}
#tacticalOpsRoot .sd-attack-key{border:1px dashed #ffcf65;background:#f3cc4922}
#tacticalOpsRoot .sd-impact-key{border:1px solid #ff8585;background:#f35d6548}
#tacticalOpsRoot .sd-support-key{border:1px dashed #88efb8;background:#4de89f22}
#tacticalOpsRoot .sd-map-legend .sd-toggle[aria-pressed=true]{color:#e0c5ff;border-color:#c5a3ff}
#tacticalOpsRoot .t-battle .t-cell[data-defense-deploy=true]::before{background:transparent!important;border:none!important;box-shadow:none!important}
#tacticalOpsRoot .t-battle .t-cell[data-defense-deploy=true]::after{background:#0d273e!important;border:1px solid #8edcff!important;width:7px!important;height:7px!important;transform:translate(-50%,-50%) rotate(45deg)!important;box-shadow:0 0 0 1px #071b2d!important}

#tacticalOpsRoot .t-defense-compact-dock {
  display:grid;grid-template-columns:minmax(0,1fr);gap:3px;min-width:0;
  padding:4px max(6px,var(--ah-safe-right,0px)) calc(4px + var(--t-battle-safe-bottom,0px)) max(6px,var(--ah-safe-left,0px));
  background:#091521;flex-shrink:0;overflow-y:auto;overscroll-behavior-y:contain;
  max-height:calc(100dvh - 212px);min-height:0;
}
#tacticalOpsRoot .sd-head,#tacticalOpsRoot .sd-summary,#tacticalOpsRoot .sd-actions{display:flex;align-items:center;justify-content:space-between;gap:5px;min-width:0}
#tacticalOpsRoot .sd-head strong,#tacticalOpsRoot .sd-head small{font:700 11px/14px system-ui,sans-serif;color:#c8e0e8}
#tacticalOpsRoot .sd-toggle{flex:none;min-height:30px;border:1px solid #506c7b;background:#13232c;color:#e2dcc9;border-radius:4px;display:flex;gap:3px;align-items:center;padding:3px 7px;font:700 10px/12px system-ui,sans-serif;cursor:pointer}
#tacticalOpsRoot .sd-toggle svg{width:12px;height:12px;flex:none}
#tacticalOpsRoot .sd-roster{display:grid;gap:3px;grid-template-columns:repeat(3,minmax(0,1fr))}
#tacticalOpsRoot .sd-roster .t-btn,#tacticalOpsRoot .sd-variants .t-btn{letter-spacing:.02em;font-size:10px;min-width:0;min-height:42px;padding:3px;white-space:normal;overflow-wrap:anywhere}
#tacticalOpsRoot .sd-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;min-width:0;padding:1px 2px;gap:3px;background:#112331;border:1px solid #345364;border-radius:5px}
#tacticalOpsRoot .sd-row.is-selected{border-color:#d5b96e;background:#1b2b35}
#tacticalOpsRoot .sd-unit{display:flex;gap:6px;align-items:center;min-width:0;color:#eff4f5;text-align:left;background:transparent;border:0;padding:2px;min-height:42px;cursor:pointer}
#tacticalOpsRoot .sd-portrait{width:34px;height:34px;flex:none;border-radius:4px;overflow:hidden;position:relative;background:#0a1822;border:1px solid #496879;display:grid;place-items:center}
#tacticalOpsRoot .sd-portrait img,#tacticalOpsRoot .sd-art img{width:100%;height:100%;position:absolute;inset:0;object-fit:contain;display:block}
#tacticalOpsRoot .sd-portrait img{object-fit:cover}
#tacticalOpsRoot .sd-portrait svg{width:20px;height:20px;color:#aac8d8}
#tacticalOpsRoot .sd-unit-copy{min-width:0;display:grid;gap:1px;flex:1}
#tacticalOpsRoot .sd-unit-copy strong,#tacticalOpsRoot .sd-unit-copy small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
#tacticalOpsRoot .sd-unit-copy strong{font:800 11px/14px system-ui,sans-serif;letter-spacing:.01em}
#tacticalOpsRoot .sd-unit-copy small{font:500 10px/12px system-ui,sans-serif;color:#b5ceda}
#tacticalOpsRoot .sd-placement{flex:none;color:#e0c985;font:800 13px/14px system-ui,sans-serif}
#tacticalOpsRoot .sd-skills{display:flex;gap:2px;min-width:0;justify-content:flex-end}
#tacticalOpsRoot .sd-skill{width:44px;height:44px;min-width:0;position:relative;display:grid;place-items:center;cursor:pointer;border:1px solid #456674;border-radius:4px;background:#081821;color:#d1e9ef;padding:2px}
#tacticalOpsRoot .sd-skill.is-selected{border-color:#e6bf6c;box-shadow:inset 0 0 0 1px #e6bf6c80}
#tacticalOpsRoot .sd-skill.is-down{opacity:.48}
#tacticalOpsRoot .sd-art{position:relative;width:30px;height:30px;display:grid;place-items:center}
#tacticalOpsRoot .sd-art svg{width:20px;height:20px;color:#acc3cf}
#tacticalOpsRoot .sd-skill small{position:absolute;bottom:1px;left:2px;color:#b4cdd5;background:#07151ebf;border-radius:2px;padding:0 2px;font:600 8px/11px system-ui,sans-serif}
#tacticalOpsRoot .sd-skill b{position:absolute;right:1px;top:1px;padding:1px 3px;border-radius:3px;background:#081923e8;color:#ffcf93;font:700 9px/11px system-ui,sans-serif}
#tacticalOpsRoot .sd-ready{position:absolute;right:3px;top:3px;background:#75c7a3;width:5px;height:5px;border-radius:50%;box-shadow:0 0 3px #75c7a3}
#tacticalOpsRoot .sd-summary{display:grid;grid-template-columns:minmax(0,1fr);align-items:start;gap:2px;padding:3px 2px}
#tacticalOpsRoot .sd-summary-head{display:flex;align-items:center;justify-content:space-between;gap:5px;min-width:0}
#tacticalOpsRoot .sd-summary-head strong{font:800 11px/14px system-ui,sans-serif;color:#f0e3bd;overflow-wrap:anywhere}
#tacticalOpsRoot .sd-summary-copy{min-width:0;display:grid;gap:1px;font:500 10px/13px system-ui,sans-serif;color:#b7d5e1}
#tacticalOpsRoot .sd-summary-copy strong{font:800 11px/14px system-ui,sans-serif;color:#f0e3bd}
#tacticalOpsRoot .sd-metric{color:#a9d5e7}
#tacticalOpsRoot .sd-metric b{color:#eff6f5;font-weight:700}
#tacticalOpsRoot .sd-details{display:grid;gap:4px;padding:4px;background:#122530;border:1px solid #456472;border-radius:4px;color:#bed6df;font:500 10px/13px system-ui,sans-serif;min-width:0}
#tacticalOpsRoot .sd-variants{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px}
#tacticalOpsRoot .sd-actions{position:sticky;bottom:0;z-index:1;background:#091521;padding-top:2px}
#tacticalOpsRoot .sd-actions .t-btn{flex:1;min-width:0;min-height:42px;font-size:10px;letter-spacing:.02em;padding:3px;white-space:normal}
#tacticalOpsRoot .sd-actions .t-btn-primary{flex:1.5}
#tacticalOpsRoot .sd-row button:focus-visible,#tacticalOpsRoot .sd-toggle:focus-visible{outline:2px solid #9eeeff;outline-offset:1px}
#tacticalOpsRoot .sd-brief{display:grid;gap:3px;min-width:0}
#tacticalOpsRoot .sd-brief .sd-row{width:100%;text-align:left;cursor:pointer;color:#edf7f7}
#tacticalOpsRoot .sd-brief .sd-skill{cursor:inherit;pointer-events:none}
/* Renaissance deployment command deck: metal and ice, clear state without
   changing the Battlefield Focus grid or target overlays. No runtime effects. */
#tacticalOpsRoot .t-defense-compact-dock{background:#09131b;border-top:1px solid #97754b;box-shadow:inset 0 2px #263944}
#tacticalOpsRoot .t-defense-compact-dock .sd-head strong{color:#f0c676;font-weight:750;letter-spacing:.06em;text-transform:uppercase}
#tacticalOpsRoot .t-defense-compact-dock .sd-row{background:#101c24;border-color:#344650;border-radius:3px}
#tacticalOpsRoot .t-defense-compact-dock .sd-row.is-selected{border-color:#97754b;background:#202825}
#tacticalOpsRoot .t-defense-compact-dock .sd-unit{color:#eee7d7}
#tacticalOpsRoot .t-defense-compact-dock .sd-portrait{border-color:#52636b;border-radius:1px;background:#09131b}
#tacticalOpsRoot .t-defense-compact-dock .sd-unit-copy small{color:#9cb3be}
#tacticalOpsRoot .t-defense-compact-dock .sd-placement{color:#79dbe1}
#tacticalOpsRoot .t-defense-compact-dock .sd-skill{background:#0c1820;border-color:#405461;border-radius:3px}
#tacticalOpsRoot .t-defense-compact-dock .sd-skill.is-selected{border-color:#f0c676;box-shadow:inset 0 -2px #b18c54}
#tacticalOpsRoot .t-defense-compact-dock .sd-ready{background:#79dbe1;box-shadow:none}
#tacticalOpsRoot .t-defense-compact-dock .sd-summary-head strong{color:#f0c676;font-size:12px;text-transform:capitalize}
#tacticalOpsRoot .t-defense-compact-dock .sd-metric{color:#a4b7bf}
#tacticalOpsRoot .t-defense-compact-dock .sd-metric b{color:#eee7d7}
#tacticalOpsRoot .t-defense-compact-dock .sd-details{background:#121e25;border-color:#40545e;border-radius:3px;padding:5px;gap:5px}
#tacticalOpsRoot .t-defense-compact-dock .sd-variants{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
#tacticalOpsRoot .t-defense-compact-dock .sd-variant{display:flex;gap:5px;align-items:center;min-height:44px;white-space:normal;text-align:left;overflow-wrap:normal;word-break:normal;color:#eee7d7;border-color:#405461;background:#101d25}
#tacticalOpsRoot .t-defense-compact-dock .sd-variant .sd-art{width:24px;height:24px;flex:none}
#tacticalOpsRoot .t-defense-compact-dock .sd-variant-copy{display:grid;gap:2px;min-width:0;font-size:10px;line-height:1.2;letter-spacing:0}
#tacticalOpsRoot .t-defense-compact-dock .sd-variant-copy small{font-size:9px;color:#b5c3c7}
#tacticalOpsRoot .t-defense-compact-dock .sd-variant[aria-pressed=true]{border-color:#f0c676;color:#f0c676;background:#29241b}
#tacticalOpsRoot .t-defense-compact-dock .sd-variant[aria-pressed=true] .sd-variant-copy small{color:#f0c676}
#tacticalOpsRoot .t-defense-compact-dock .sd-toggle{color:#eee7d7;background:#14232b;border-color:#405461;border-radius:3px}
#tacticalOpsRoot .t-defense-compact-dock .sd-focus-command{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:5px;min-width:0;min-height:44px;border-left:2px solid #97754b;padding:0 0 0 5px;color:#f0c676}
#tacticalOpsRoot .t-defense-compact-dock .sd-focus-command>label{display:flex;align-items:center;gap:3px;font-size:10px;font-weight:800;flex:none}
#tacticalOpsRoot .t-defense-compact-dock .sd-focus-command>label svg,#tacticalOpsRoot .t-defense-compact-dock .sd-focus-command .sd-focus-copy svg{width:15px;height:15px;flex:none}
#tacticalOpsRoot .t-defense-compact-dock .sd-focus-copy{display:flex;gap:5px;align-items:center;min-width:0}
#tacticalOpsRoot .t-defense-compact-dock .sd-focus-copy strong,#tacticalOpsRoot .t-defense-compact-dock .sd-focus-copy small{display:block;line-height:12px}
#tacticalOpsRoot .t-defense-compact-dock .sd-focus-copy strong{font-size:11px;font-weight:800;color:#f0c676}
#tacticalOpsRoot .t-defense-compact-dock .sd-focus-copy small{font-size:10px;color:#b7c7c9}
#tacticalOpsRoot .t-defense-compact-dock .sd-focus-command .sd-toggle{min-height:44px!important;min-width:52px;justify-content:center;font-size:10px!important;border-color:#97754b}
#tacticalOpsRoot .t-defense-compact-dock .sd-focus-command .sd-toggle[aria-pressed=true]{border-color:#f0c676;color:#f0c676;background:#29241b}
#tacticalOpsRoot .t-defense-compact-dock #sd-focus-target,#tacticalOpsRoot .t-defense-compact-dock #sd-spatial-map{flex:1;min-width:0;min-height:44px;color:#eee7d7;background:#13232b;border:1px solid #97754b;border-radius:3px;font:650 11px/1.2 system-ui,sans-serif}
#tacticalOpsRoot .t-defense-compact-dock .sd-actions{background:#09131b;border-top:1px solid #405461;padding-top:3px}
#tacticalOpsRoot .t-defense-compact-dock .sd-actions .t-btn{background:#101d25;border-color:#405461;color:#eee7d7;border-radius:3px}
#tacticalOpsRoot .t-defense-compact-dock .sd-actions .t-btn-primary{background:#342b1c;border-color:#f0c676;color:#f0c676;box-shadow:inset 0 -2px #97754b;font-weight:800}
#tacticalOpsRoot .t-defense-compact-dock .sd-actions .t-btn:disabled{color:#9da7aa;border-color:#47545a;box-shadow:none}
@media(max-width:600px){
 #tacticalOpsRoot .t-battle[data-realtime-defense] > .t-defense-compact-dock .sd-row>.sd-unit{background:#101d25;border-color:#405461}
 #tacticalOpsRoot .t-battle[data-realtime-defense] > .t-defense-compact-dock .sd-row.is-selected>.sd-unit{background:#26271f;border-color:#f0c676;box-shadow:inset 0 -2px #97754b}
}
@media(max-height:650px){
 #tacticalOpsRoot .t-defense-compact-dock{gap:2px;padding-block:3px calc(3px + var(--t-battle-safe-bottom,0px))}
 #tacticalOpsRoot .sd-row{padding-block:0}
 #tacticalOpsRoot .sd-unit{min-height:38px}
 #tacticalOpsRoot .sd-skill{height:38px}
 #tacticalOpsRoot .sd-portrait{width:30px;height:30px}
 #tacticalOpsRoot .sd-actions .t-btn{min-height:38px}
 #tacticalOpsRoot .sd-details [data-training-skill-preview] svg{width:52px;height:52px}
}
/* V2: a single authored command surface. Larger actionable setup controls,
   noninteractive combat skill-readouts remain compact so the field stays primary. */
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase]{
 --sd-safe-left:max(var(--ah-safe-left,0px),env(safe-area-inset-left,0px),var(--tg-safe-area-inset-left,0px));
 --sd-safe-right:max(var(--ah-safe-right,0px),env(safe-area-inset-right,0px),var(--tg-safe-area-inset-right,0px));
 --sd-safe-bottom:max(var(--t-battle-safe-bottom,0px),var(--ah-chrome-bottom,0px),var(--tg-safe-area-inset-bottom,0px));
 padding-left:max(5px,var(--sd-safe-left))!important;padding-right:max(5px,var(--sd-safe-right))!important;
 padding-bottom:calc(4px + var(--sd-safe-bottom))!important;
 background:#0a131a;border-top:1px solid #987952;box-shadow:inset 0 2px #283740;
}
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-head strong{font-size:11px;color:#e9d2aa}
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-toggle{
 min-height:44px!important;min-width:44px;border-color:#5a6c72;border-radius:3px;
 background:#142128;color:#eee7d7;font-size:10px;letter-spacing:.01em;
}
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-map-legend{
 display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;min-width:0;gap:5px;
}
#tacticalOpsRoot .t-defense-compact-dock .sd-legend-keys{display:flex;flex-wrap:wrap;gap:3px 7px;align-items:center;min-width:0;line-height:13px}
#tacticalOpsRoot .t-defense-compact-dock .sd-legend-keys span{font-size:10px;color:#d3dfe0;min-width:0}
#tacticalOpsRoot .t-defense-compact-dock .sd-legend-keys i{flex:none}
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-summary{
 display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;column-gap:5px;align-items:center;min-height:44px;
}
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-summary-head{display:contents}
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-summary-head strong{
 grid-column:1;grid-row:1;color:#f0c676;font:700 14px/16px Georgia,serif;overflow-wrap:normal;min-width:0;
}
#tacticalOpsRoot .t-defense-compact-dock .sd-summary-head .sd-toggle{grid-column:2;grid-row:1/3;align-self:stretch}
#tacticalOpsRoot .t-defense-compact-dock .sd-summary-copy{grid-column:1;grid-row:2}
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-actions .t-btn{
 min-height:44px!important;max-height:none!important;color:#eee7d7;
}
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-actions .t-btn-primary{
 color:#f0c676;border-color:#c8a166;background:#31271b;box-shadow:inset 0 -2px #97754b;
}
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-actions .t-btn:disabled{
 color:#8e9d9f;border-color:#465159;background:#152129;box-shadow:none;
}
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-roster .t-btn,
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-variant{min-height:44px!important;max-height:none!important}
#tacticalOpsRoot .t-defense-compact-dock .sd-row.is-selected .sd-portrait{border-color:#d1ae69;box-shadow:inset 0 0 0 1px #97754b}
#tacticalOpsRoot .t-defense-compact-dock .sd-skill .sd-ready{border-radius:1px;transform:rotate(45deg)}
#tacticalOpsRoot .t-defense-compact-dock .sd-unit-copy strong{color:#f1e9da}
#tacticalOpsRoot .t-defense-compact-dock .sd-unit-copy small{color:#adc2c7}
#tacticalOpsRoot .t-defense-compact-dock .sd-skill.is-selected{background:#30281c}
#tacticalOpsRoot .t-defense-compact-dock .sd-focus-command .sd-toggle{border-color:#9a794b}
#tacticalOpsRoot .t-defense-compact-dock .sd-variant[aria-pressed=true]{background:#28251e;border-color:#d5b074}
#tacticalOpsRoot .t-defense-compact-dock .sd-head:has(.sd-head-map){display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:4px}
#tacticalOpsRoot .t-defense-compact-dock .sd-head:has(.sd-head-map) strong{min-width:0;white-space:normal;overflow-wrap:normal;line-height:13px;letter-spacing:.025em}
#tacticalOpsRoot .t-defense-compact-dock .sd-head-map[aria-pressed=true]{color:#e0c5ff;border-color:#c5a3ff}
#tacticalOpsRoot .t-battle > .t-defense-compact-dock[data-defense-dock-phase] .sd-map-legend:not(:has(button)){display:flex;min-height:14px}
#tacticalOpsRoot .t-battle[data-realtime-defense] > .t-defense-compact-dock[data-squad-coverage=all] .sd-metric[data-defense-squad-reach=true]{display:block!important}
#tacticalOpsRoot .t-battle[data-realtime-defense] > .t-defense-compact-dock[data-squad-coverage=all] .sd-metric[data-defense-selected-reach=true]{display:none!important}
#tacticalOpsRoot .t-battle[data-realtime-defense] > .t-defense-compact-dock[data-squad-coverage=selected] .sd-metric[data-defense-squad-reach=true]{display:none!important}
@media(max-width:600px) and (max-height:500px){
 #tacticalOpsRoot .t-battle[data-realtime-defense] > .t-defense-compact-dock[data-squad-coverage=all] .sd-summary-copy{display:grid!important}
}

@media(max-width:600px){
 #tacticalOpsRoot .t-battle[data-realtime-defense] > .t-defense-compact-dock[data-defense-dock-phase=setup] .sd-row.is-selected .sd-skill{height:44px!important;min-height:44px!important}
 #tacticalOpsRoot .t-battle[data-realtime-defense] > .t-defense-compact-dock[data-defense-dock-phase=active] .sd-row > .sd-unit{min-height:44px!important}
}
@media(max-width:340px){
 #tacticalOpsRoot .t-defense-compact-dock .sd-legend-keys{column-gap:6px;row-gap:2px}
 #tacticalOpsRoot .t-defense-compact-dock .sd-summary-head strong{font-size:12px}
 #tacticalOpsRoot .t-defense-compact-dock .sd-toggle{letter-spacing:0}
}

`;
function Chevron({open}:{open:boolean}){return open?<ChevronUp aria-hidden="true"/>:<ChevronDown aria-hidden="true"/>;}
function Portrait({unit,identity,loan=false,historical=false}:{unit:Pick<UnitDef,"defId"|"sprite"|"portrait"|"role">;identity?:PlayerIdentity;loan?:boolean;historical?:boolean}){
 const Glyph=unit.role==="companion"?PawPrint:UserRound;
 return <span className="sd-portrait" aria-hidden="true"><Glyph/><CanonicalUnitPortrait unitId={unit.defId} fallbackUrl={unit.portrait||unit.sprite} identity={identity} loan={loan} historical={historical}/></span>;
}
function SkillArt({skill}:{skill:SkillDef}){
 const src=tacticalActionImageForSkill(skill.id);
 return <span className="sd-art" aria-hidden="true"><Shield/>{src?<img key={src} alt="" src={src} decoding="async" onError={e=>{e.currentTarget.hidden=true;e.currentTarget.style.display="none";}}/>:null}</span>;
}
type BriefRow={unit:UnitDef;skills?:SkillDef[]};
export function SquadBriefLineup({rows,petRole,onReview,locked=false}:{rows:BriefRow[];petRole?:string|null;onReview:(id:string)=>void;locked?:boolean}){
 return <div className="sd-brief" aria-label="Selected squad and equipped abilities"><style>{cssText}</style>
   <div className="sd-head"><strong>{locked?"SAVED SQUAD":"SELECTED SQUAD"} · {rows.length}</strong><small>{locked?"Abilities locked in run":"Tap a unit to review"}</small></div>
   {rows.map(({unit,skills})=><button type="button" key={unit.defId} className="sd-row" aria-label={unit.name+", "+squadRoleLabel(unit,petRole)+(skills?.length?", "+skills.map(s=>s.name).join(", "):"")+". View loadout"} onClick={()=>onReview(unit.defId)}>
      <span className="sd-unit"><Portrait unit={unit} historical={locked}/><span className="sd-unit-copy"><strong>{unit.name}</strong><small>{squadRoleLabel(unit,petRole)}</small></span></span>
      <span className="sd-skills">{skills?.map(skill=><span className="sd-skill" key={skill.id} data-brief-equipped-skill={skill.id} title={skill.name}><SkillArt skill={skill}/><small>{skill.slot}</small></span>)}</span>
   </button>)}
 </div>;
}
const DefenseRow=memo(function DefenseRow({unit,skills,active,skillIndex,setup,placed,role,hp,cd,down,rt,identity}:{unit:CombatUnit;skills:SkillDef[];active:boolean;skillIndex:number;setup:boolean;placed:boolean;role:string;hp:number;cd:Record<string,number>;down:boolean;rt:boolean;identity?:PlayerIdentity}){
 return <div className={`sd-row ${active?"is-selected":""}`} data-defense-unit={unit.id}>
   <button type="button" className="sd-unit" title={role.includes("Field model")?"Standard field model — equipped skin retained in portrait":undefined} aria-description={role.includes("Field model")?"Standard field model; equipped skin shown in portrait":undefined} aria-label={unit.name+(setup?(placed?" ✓":" ＋"):"")} aria-pressed={active} onClick={()=>useBattleStore.getState().selectDefenseUnit(unit.id)}>
     <Portrait unit={unit} identity={identity} loan={!identity}/><span className="sd-unit-copy"><strong>{unit.name}</strong><small>{role}{!setup?(down?" · Down":" · "+hp+" HP"):""}</small></span>
     {setup?<span className="sd-placement" aria-hidden="true">{placed?"✓":"＋"}</span>:null}
   </button>
   <div className="sd-skills" role="group" aria-label={unit.name+" equipped abilities"}>
     {skills.map((sk,i)=>{
       const cooldown=cd[sk.id]??0,ready=cooldown<=0&&!down,picked=setup&&active&&skillIndex===i;
       return <button key={sk.id} type="button" className={`sd-skill ${picked?"is-selected":""} ${down?"is-down":""}`} data-defense-equipped-skill={sk.id} data-defense-skill-unit={unit.id} aria-label={unit.name+" "+sk.name+" · "+sk.slot+(setup?"":down?" · Down":ready?" · Ready":" · Cooldown "+Math.ceil(cooldown)+(rt?" seconds":" turns"))} title={sk.name} aria-pressed={setup?picked:undefined}
         onClick={()=>{const state=useBattleStore.getState();if(state.squadDefense?.selected!==unit.id)state.selectDefenseUnit(unit.id);if(setup)useBattleStore.getState().selectDefenseSkill(i);}}>
         <SkillArt skill={sk}/><small>{sk.slot}</small>{setup?null:ready?<span className="sd-ready" aria-hidden="true"/>:<b>{down?"—":Math.ceil(cooldown)}</b>}
       </button>;
     })}
   </div>
 </div>;
},(a,b)=>a.unit===b.unit&&a.identity===b.identity&&a.skills===b.skills&&a.active===b.active&&a.skillIndex===b.skillIndex&&a.setup===b.setup&&a.placed===b.placed&&a.role===b.role&&a.hp===b.hp&&a.down===b.down&&a.rt===b.rt&&a.skills.every(sk=>Math.ceil(a.cd[sk.id]??0)===Math.ceil(b.cd[sk.id]??0)));

export function DefenseSquadDock({session,coverage,wholeCoverage,squadCoverageVisible,toggleSquadCoverage,fieldModel=false}:{session:SquadDefenseSession;coverage:DefenseCoverage|null|undefined;wholeCoverage:{covered:number;total:number}|null;squadCoverageVisible:boolean;toggleSquadCoverage:()=>void;fieldModel?:boolean}){
 const setup=session.phase==="setup",training=session.training,rt=session.mode==="realtime";
 const focusAvailable=defenseFocusAvailable(session);
 const command=focusAvailable&&session.view&&"elapsedMs" in session.view?session.view.command:undefined;
 const [rosterOpen,setRosterOpen]=useState(false),[detailsOpen,setDetailsOpen]=useState(false);
 const roster=training?.available??session.personal?.available;
 const skillsById=useMemo(()=>new Map(session.kit.map(u=>[u.id,unitSkills(u).map(s=>rtThrustSkill(s,session.map?.thrustPolicy))])),[session.kit,session.map?.thrustPolicy]);
 const selected=session.kit.find(u=>u.id===session.selected);
 const skill=skillsById.get(session.selected)?.[session.skillIndex];
 const base=setup?training?.baseKit.find(u=>u.id===session.selected):undefined;
 const variants=base?trainingVariantsFor(base,training?.petRole):[];
 const chosen=variants.find(v=>v.id===training?.choices[base?.id??""]);
 const baseSkill=base&&skill?unitSkills(base).find(sk=>sk.slot===skill.slot):undefined;
 const canSwitch=setup&&roster?.length===4&&(!session.challenge||session.challenge.stageIndex===0||!!session.challenge.version);
 const role=training?.petRole??session.personal?.petRole??null;
 const placed=session.kit.filter(u=>session.placement[u.id]).length;
 const allyHits=coverage?.support?session.kit.filter(u=>{const p=session.placement[u.id];return p&&coverage.cells.some(c=>c.c===p.c&&c.r===p.r)}).length:0;
 return <div className="t-dock t-defense-compact-dock" data-defense-dock-phase={setup?"setup":"active"} data-squad-coverage={squadCoverageVisible?"all":"selected"} aria-label="Squad Defense controls" style={{display:"grid",gridTemplateColumns:"minmax(0,1fr)",gap:3,flexShrink:0,minWidth:0}}><style>{cssText}</style>
   {setup&&detailsOpen?<style>{`#tacticalOpsRoot .t-battle .t-command-cue p{display:none!important}`}</style>:null}
   {setup?<div className="sd-head"><strong>{training&&!session.personal?"LOAN SQUAD":session.personal?"YOUR SQUAD":"TRAINING SQUAD"} · {placed}/{session.kit.length} placed</strong>
     {canSwitch?<button type="button" className="sd-toggle" aria-label="Change squad" aria-expanded={rosterOpen} onClick={()=>{setRosterOpen(v=>!v);setDetailsOpen(false);}}>CHANGE SQUAD <Chevron open={rosterOpen}/></button>:null}
     {canSwitch?<button type="button" className="sd-toggle sd-head-map" aria-pressed={squadCoverageVisible} onClick={toggleSquadCoverage}>{squadCoverageVisible?"SKILL":"SQUAD MAP"}</button>:null}
   </div>:null}
   {canSwitch&&rosterOpen?<div className="sd-roster" role="group" aria-label={training&&!session.personal?"Select loan training squad":"Select your squad"}>
     {[[0,1,3],[0,2,3],[0,1,2]].map(indices=>{const ids=indices.map(i=>roster[i].id),active=ids.every((id,i)=>session.kit[i]?.id===id);
       return <button key={ids.join("|")} type="button" className={`t-btn ${active?"t-btn-primary":""}`} aria-pressed={active} onClick={()=>{useBattleStore.getState().selectPersonalSquad(ids);setRosterOpen(false);}}>
         {indices.slice(1).map(i=>i===3?(training&&!session.personal?"MYSTIC LOAN":"PET"):roster[i].name).join(" + ")}
       </button>})}
   </div>:null}
   {session.kit.map(unit=>{const observed=setup?undefined:session.view?.battle.units.find(u=>u.id===unit.id);
     return <DefenseRow key={unit.id} unit={unit} skills={skillsById.get(unit.id)??[]} active={session.selected===unit.id} skillIndex={session.selected===unit.id?session.skillIndex:-1} setup={setup} placed={!!session.placement[unit.id]} role={squadRoleLabel(unit,role)+(unit.id==="alpha"&&fieldModel?" · Field model":"")} hp={observed?.hp??unit.hp} cd={observed?.cooldowns??unit.cooldowns} down={!!observed?.defeated} rt={rt} identity={session.personal?.identity}/>;})}
   {setup?<div className="sd-map-legend" aria-label="Battlefield legend"><div className="sd-legend-keys"><span><i className="sd-deploy-key"/>Deploy</span><span><i className="sd-attack-key"/>Reach</span><span><i className="sd-impact-key"/>Impact</span><span><i className="sd-support-key"/>Support</span></div>{!canSwitch?<button type="button" className="sd-toggle" aria-pressed={squadCoverageVisible} onClick={toggleSquadCoverage}>{squadCoverageVisible?"SKILL":"SQUAD MAP"}</button>:null}</div>:null}
   {setup&&selected&&skill?<div className="sd-summary">
     <div className="sd-summary-head"><strong>{skill.name}</strong>
       <button type="button" className="sd-toggle" aria-label={training?"Training variants and skill details":"Skill details"} aria-expanded={detailsOpen} onClick={()=>{setDetailsOpen(v=>!v);setRosterOpen(false);}}>{training?"CHANGE SKILL":"SKILL INFO"}<Chevron open={detailsOpen}/></button>
     </div>
     <div className="sd-summary-copy">
       <span className="sd-metric" data-defense-aim-label><span style={{color:coverage?.support?"#93e0b7":"#ffcf65"}}>Aim</span> <b>{defenseAimLabel(skill)}</b> · <span style={{color:coverage?.support?"#93e0b7":"#ff8585"}}>Effect</span> <b>{defenseEffectLabel(skill)}</b></span>
       {coverage?<span className="sd-metric" data-defense-selected-reach>{coverage.support?"Possible ally reach "+allyHits+" placed":`Possible route reach ${coverage.pathCells}${wholeCoverage?"/"+wholeCoverage.total:""} route tiles`}</span>:null}
       {wholeCoverage?<span className="sd-metric" data-defense-squad-reach>Squad possible <b>{wholeCoverage.covered}/{wholeCoverage.total}</b> possible route tiles</span>:null}
     </div>
   </div>:null}
   {setup&&detailsOpen&&selected&&skill?<section className="sd-details" aria-label="Selected skill details">
     {training&&base?<>{variants.length?<><span>One trial skill per unit. Changing it restores the previous slot; Keep Base restores your starting kit.</span><div role="group" className="sd-variants" aria-label="Choose training skill variant"><button className={`t-btn sd-variant ${!chosen?"t-btn-primary":""}`} type="button" aria-pressed={!chosen} disabled={!skillTrainingEnabled()} onClick={()=>useBattleStore.getState().selectTrainingVariant(base.id)}><span className="sd-art" aria-hidden="true"><Shield/></span><span className="sd-variant-copy"><strong>Keep Base</strong><small>{!chosen?"Selected":"Original kit"}</small></span></button>
       {variants.map(v=><button type="button" key={v.id} data-training-variant={v.id} className={`t-btn sd-variant ${chosen?.id===v.id?"t-btn-primary":""}`} aria-pressed={chosen?.id===v.id} disabled={!skillTrainingEnabled()} onClick={()=>useBattleStore.getState().selectTrainingVariant(base.id,v.id)}><SkillArt skill={v.skill}/><span className="sd-variant-copy"><strong>{v.name}</strong><small>{v.slot} · {chosen?.id===v.id?"Selected":"Trial"}</small></span></button>)}</div>
       <span>{baseSkill?`Original ${baseSkill.slot}: ${baseSkill.name}. `:""}{chosen?`Trial ${chosen.slot}: ${chosen.name}. ${chosen.tradeoff}`:"No trial skill selected."}</span>
       </>:base.id.startsWith("pet:")?<span>Fracture Cascade requires a Mystic pet.</span>:null}
     </>:null}
     <TrainingSkillPreview skill={skill} compact mode={rt?"realtime":"classic"}/>
     {session.personal?<span>{selected.hp} HP · {selected.atk} ATK · {selected.def} DEF · {selected.spd} SPD{selected.id==="alpha"?" · Lv "+session.personal.alphaLevel+(session.personal.gearSummary?" · Gear "+session.personal.gearSummary:""):""}</span>:null}
   </section>:null}
   {setup&&(defenseTrainingMapAvailable(session)||defenseTrainingMapBlocked(session)&&session.training&&!session.challenge)?<section className="sd-focus-command" aria-label="Spatial map training"><label htmlFor="sd-spatial-map" style={{display:"grid",gap:2,flex:"1 1 auto",minWidth:0,whiteSpace:"normal",fontSize:11}}>Battlefield<small style={{color:"#b7c7c9",fontSize:9,fontWeight:500}}>Switch clears positions</small></label><select id="sd-spatial-map" aria-label="Spatial training map" value={session.map?.id===SPATIAL_PRECISION_TRAINING_MAP_ID?"precision":session.map?.id===SPATIAL_TRAINING_MAP_ID?"split":"original"} onChange={e=>{if(e.target.value==="original"||e.target.value==="split"||e.target.value==="precision")useBattleStore.getState().setDefenseTrainingMap(e.target.value)}} style={{flex:"0 0 56%",maxWidth:"57%",minHeight:44}}><option value="original">Relay Siege</option><option value="split" disabled={!defenseTrainingMapAvailable(session)}>Three Approaches</option>{(defensePrecisionTrainingMapAvailable(session)||session.map?.id===SPATIAL_PRECISION_TRAINING_MAP_ID)&&<option value="precision" disabled={!defensePrecisionTrainingMapAvailable(session)}>Three Approaches · Precision</option>}</select></section>:null}
   {focusAvailable&&setup?<div className="sd-focus-command">
     <div className="sd-focus-copy"><Crosshair aria-hidden="true"/><div><strong>Focus Target</strong><small>Optional · tap an enemy in range</small></div></div>
     <button type="button" className="sd-toggle" aria-label="Enable focus target training" aria-pressed={!!session.focusCommand} onClick={()=>useBattleStore.getState().toggleDefenseFocus()}>FOCUS {session.focusCommand?"ON":"OFF"}</button>
   </div>:null}
   {command?<div className="sd-focus-command">
     <label htmlFor="sd-focus-target"><Crosshair aria-hidden="true"/> FOCUS</label>
     <select id="sd-focus-target" aria-label="Focus target" value={command.targetId??""} onChange={e=>useBattleStore.getState().setDefenseFocusTarget(e.currentTarget.value||null)}>
       <option value="">{command.availableIds.length?"AUTOMATIC":"AUTO · No target in reach"}</option>
       {command.availableIds.map(id=>{const enemy=session.view?.battle.units.find(u=>u.id===id),arrival=session.map?.arrivals.find(a=>a.id===id);return <option key={id} value={id}>{enemy?.name??id}{arrival?" · "+arrival.lane.toUpperCase()+" "+arrival.wave:""} ({enemy?.hp??0} HP)</option>;})}
     </select>
     {command.targetId?<button type="button" className="sd-toggle" aria-label="Clear focus" onClick={()=>useBattleStore.getState().setDefenseFocusTarget(null)}>CLEAR</button>:null}
   </div>:null}
   <div className="sd-actions">
     {setup?<><button type="button" className="t-btn" onClick={()=>useBattleStore.getState().closeSquadDefense()}>BACK</button>
       {session.personal&&!!session.challenge?.version&&!session.authority?<button type="button" className="t-btn" aria-label="Edit build between stages" onClick={()=>useBattleStore.getState().suspendDefenseBuild()}>EDIT BUILD</button>:null}
       {training&&relaySiegePracticeEnabled()?<button type="button" className="t-btn" aria-label="TEST IN TURN-BASED PRACTICE" disabled={!skillTrainingEnabled()} onClick={()=>useBattleStore.getState().openTrainingTurnBased()}>TURN-BASED TEST</button>:null}
       <button type="button" className="t-btn t-btn-primary" disabled={useBattleStore.getState().busy||placed!==session.kit.length||!!training&&!skillTrainingEnabled()||defenseTrainingMapBlocked(session)} onClick={()=>{unlockAudio();useBattleStore.getState().startSquadDefense()}}>START DEFENSE</button></>
       :<><button type="button" className="t-btn" onClick={()=>useBattleStore.getState().closeSquadDefense()}>EXIT</button>{!session.challenge?<button type="button" className="t-btn" onClick={()=>{setDetailsOpen(false);setRosterOpen(false);useBattleStore.getState().redeploySquadDefense();}}>REDEPLOY</button>:null}<button type="button" className="t-btn t-btn-primary" onClick={()=>session.phase==="paused"?useBattleStore.getState().resumeSquadDefense():useBattleStore.getState().pauseSquadDefense()}>{session.phase==="paused"?"RESUME":"PAUSE"}</button></>}
   </div>
 </div>;
}
