import { Award, BookOpen, Check, ChevronRight, Crosshair, Flag, LockKeyhole, Medal, PawPrint, Shield, Sparkles, Target } from "lucide-react";
import type { CSSProperties } from "react";
import { useBattleStore } from "../store/battleStore";
import { masteryDef, masteryRecord, type MasteryRecord } from "../data/packMastery";
import { FIELD_OPTIONS, FIELD_RECOGNITION, fieldMasteryUnlocked, frameworkDistinction } from "../data/fieldMastery";
import { VETERAN_OPTIONS } from "../data/veteran";
import { getMissionDef } from "../data/operations";
import { UNIT_DEFS } from "../data/units";
import { getSkill } from "../data/skills";
import { growthHero, resolveGrowthSkill, type HeroId } from "../data/playerGrowth";
import type { FoundationProgressionState } from "../host/foundationProgression";
import { squadGoal, squadStage, squadGoalUnavailable, type SquadGoal } from "./squadDevelopment";
import { HERO_TITLES, availableAtlasUpgrade } from "./signalAtlas/model";
import { SIGNAL_ATLAS_PREMIUM_ART } from "./signalAtlas/signalAtlasAssets";
import { CommanderPortrait, IdentityImage } from "./PlayerIdentity";
import { tacticalActionImageForSkill } from "./tacticalActionIcons";

const heroIds=["alpha","ally-02","ally-03"] as const;
const roles:Record<HeroId,{title:string;short:string;description:string;Icon:typeof Shield}> = {
  alpha:{title:"Pack leader",short:"Leader",description:"Melee pressure and squad command.",Icon:Flag},
  "ally-02":{title:"Tactical hunter",short:"Control",description:"Threat control, pursuit and interruption.",Icon:Target},
  "ally-03":{title:"Squad support",short:"Support",description:"Protection, healing and pack sustain.",Icon:Shield},
};
const portraits:Record<HeroId,string> = {
  alpha:SIGNAL_ATLAS_PREMIUM_ART.alphaCloseup,
  "ally-02":UNIT_DEFS["ally-02"].portrait,
  "ally-03":"/images/tactical_ops/ally03-portrait.png",
};

type Milestone = {label:string;value:string;status:"earned"|"current"|"locked"|"recorded";hint:string;Icon:typeof Shield};
function CampaignRail({record,state,unitId}:{record:MasteryRecord;state:FoundationProgressionState;unitId:string}) {
  const field=state.fieldOps;
  const career=record.fieldMastery;
  const breadth=career?.missionIds.length??0,service=career?.rotations??0;
  const masteryAvailable=!!(field?.fieldMasteryAvailable||career);
  const veteranAvailable=!!(field?.veteranProgressionAvailable||record.veteran);
  const rows:Milestone[]=[
    {label:"Foundation",value:`${record.progress}/8`,status:record.progress===8?"earned":"current",hint:record.progress===8?"Specialization earned":"Train to 8 Mastery",Icon:Shield},
    {label:"Veteran",value:veteranAvailable?`${record.veteran?.credits??0}/12`:"—",status:record.stage===4?"earned":record.progress===8&&veteranAvailable?"current":"locked",hint:record.stage===4?"Veteran earned":record.progress===8?"Advanced credits + diversity":"Requires Foundation",Icon:Medal},
    {label:"Field",value:masteryAvailable&&record.stage===4?`${breadth}/6`:"—",status:breadth===6?"earned":record.stage===4&&masteryAvailable?"current":"locked",hint:breadth===6?"Field Master":"Distinct Advanced operations",Icon:Crosshair},
    {label:"Service",value:masteryAvailable&&record.stage===4?String(service):"—",status:career?.rotations?"recorded":record.stage===4&&masteryAvailable?"current":"locked",hint:"Eligible service rotations · recognition only",Icon:Award},
  ];
  const role=unitId.startsWith("pet:")?state.equippedPet?.frameworkRole:undefined;
  const fw=role?career?.petFramework?.[role]:career?.framework;
  const showProof=breadth===6&&Boolean((unitId.startsWith("pet:")?field?.rosterFrameworkAvailable&&role:field?.masteryFrameworkAvailable)||fw);
  const nextRecognition=FIELD_RECOGNITION.find(n=>n>service);
  return <div className="t-sq-career">
    <div className="t-sq-section-title"><span>CAREER PATH</span><small>Recorded milestones</small></div>
    <ol className="t-sq-milestones" aria-label="Career milestones">{rows.map(({Icon,label,value,status,hint})=>
      <li key={label} className={`is-${status}`} aria-label={`${label} ${value} — ${hint}`}>
        <span className="t-sq-medal"><Icon aria-hidden size={17}/><span className="t-sq-state-mark">{status==="earned"?<Check size={10}/>:status==="locked"?<LockKeyhole size={10}/>:null}</span></span>
        <strong>{value}</strong><span>{label}</span>
      </li>)}</ol>
    {showProof?<div className="t-sq-career-note"><Sparkles size={14} aria-hidden/><span>Career proofs <b>{fw?.proofs.length??0}/6</b>{frameworkDistinction(fw)?` · ${frameworkDistinction(fw)}`:" · separate accomplishments"}</span></div>:null}
    {record.stage===4&&masteryAvailable?<div className="t-sq-career-note"><Award size={15} aria-hidden/><span>{nextRecognition?`Next service distinction: ${nextRecognition} eligible rotations`:"Permanent service continues · recognition only"}</span></div>:record.progress<8?<div className="t-sq-career-note"><LockKeyhole size={14} aria-hidden/><span>Veteran unlocks after Foundation · Field follows Veteran.</span></div>:null}
  </div>;
}

type Tradeoff = {title:string;changes:{text:string;down?:boolean}[];meaning:string};
function nextTradeoff(record:MasteryRecord,kind:"CNC"|"SHADOW"|"PET",state:FoundationProgressionState):Tradeoff|null {
  if(record.stage===4&&state.fieldOps?.fieldMasteryAvailable&&!fieldMasteryUnlocked(record.fieldMastery,kind)){
    const name=FIELD_OPTIONS[kind].name;
    return kind==="CNC"?{title:name,changes:[{text:"Range +1"},{text:"Direct damage removed",down:true},{text:"Cooldown +1",down:true}],meaning:"PRESSURE controls farther threats without stepping closer."}:
      kind==="SHADOW"?{title:name,changes:[{text:"MEND reach +2"},{text:"RESTORER radius +1"},{text:"Cooldown +1",down:true}],meaning:"Rescue allies from a wider position."}:
      {title:name,changes:[{text:"Status duration +1"},{text:"Direct damage removed",down:true},{text:"Cooldown +1",down:true}],meaning:"Keep the companion's second ability effective longer."};
  }
  if(record.stage===3&&state.fieldOps?.veteranProgressionAvailable){
    const name=VETERAN_OPTIONS[kind].name;
    return kind==="CNC"?{title:name,changes:[{text:"Radius-1 control"},{text:"No damage",down:true},{text:"Range −1 · CD +1",down:true}],meaning:"Control a cluster rather than hit one threat."}:
      kind==="SHADOW"?{title:name,changes:[{text:"Guard 3 turns"},{text:"No healing",down:true},{text:"Radius −1 · CD +1",down:true}],meaning:"Trade healing and coverage for durable protection."}:
      {title:name,changes:[{text:"Recover range 3"},{text:"A2 cooldown +1",down:true}],meaning:"Recover objectives from farther away; less frequent control."};
  }
  return null;
}

export function SquadDevelopment({chosen,onChoose,openAtlas,openMastery,openGoal}:{chosen:string;onChoose:(id:string)=>void;
  openAtlas:(hero:HeroId,target?:ReturnType<typeof availableAtlasUpgrade>)=>void;
  openMastery:(unitId:string)=>void;
  openGoal:(goal:SquadGoal)=>void;
}) {
  const state=useBattleStore(s=>s.progression);
  const identity=useBattleStore(s=>s.identity);
  const ready=useBattleStore(s=>s.progressionStatus==="ready"&&!s.busy&&!s.progressionCommitPending&&!s.progressionError);
  const pet=state?.equippedPet;const ids=[...heroIds,...(pet?[`pet:${pet.id}`]:[])];
  const unitId=ids.includes(chosen)?chosen:"alpha",heroId=heroIds.find(id=>id===unitId);
  const name=(id:string)=>heroIds.includes(id as HeroId)?HERO_TITLES[id as HeroId]:pet?.name??"PET";
  const role=heroId?roles[heroId]:{title:pet?.frameworkRole?`${pet.frameworkRole} companion`:"Tactical companion",short:"Companion",
    description:pet?.frameworkRole==="feral"?"Role kit: protection.":pet?.frameworkRole==="mystic"?"Role kit: weakening threats.":pet?.frameworkRole==="trickster"?"Role kit: mobility and control.":"Mobile objective support.",Icon:PawPrint};
  const growth=heroId?growthHero(state?.playerGrowth,heroId):undefined;
  const mastery=masteryDef(unitId),record=masteryRecord(state?.packMastery,unitId);
  const upgrade=heroId&&state&&ready?availableAtlasUpgrade(state,heroId):null;
  const goal=state&&ready?squadGoal(state,unitId):null;
  const points=state?.playerGrowth?Math.max(0,state.playerGrowth.earnedPoints-state.playerGrowth.spentPoints):null;
  const trade=mastery&&state?nextTradeoff(record,mastery.name as "CNC"|"SHADOW"|"PET",state):null;
  const coreIds=heroId?UNIT_DEFS[heroId].skillIds:["pet-bite","pet-hamstring"];
  const proof=unitId==="alpha"?state?.fieldOps?.commanderFramework:pet?.frameworkRole&&unitId.startsWith("pet:")?record.fieldMastery?.petFramework?.[pet.frameworkRole]:record.fieldMastery?.framework;
  const advanced=proof?.selected?({
    "close-watch-v1":"CLOSE WATCH","remote-shelter-v1":"REMOTE SHELTER","directed-signal-v1":"DIRECTED SIGNAL","pack-brace-v1":"PACK BRACE","scatter-snare-v1":"SCATTER SNARE","fracture-v1":"FRACTURE"
  }[proof.selected]):mastery&&record.fieldMastery?.enabled?FIELD_OPTIONS[mastery.name as "CNC"|"SHADOW"|"PET"].name:mastery&&record.veteran?.enabled?VETERAN_OPTIONS[mastery.name as "CNC"|"SHADOW"|"PET"].name:null;
  const goalMission=goal?getMissionDef(goal.missionId):null;
  const RoleIcon=role.Icon;

  return <section className="t-squad-development" aria-label="Squad development">
    <header className="t-sq-bay">
      <div className="t-sq-bay-head"><div><span className="t-kicker">DEPLOYMENT BAY</span><h2>YOUR SQUAD</h2></div><span className="t-sq-unit-count">{ids.length} <small>UNITS</small></span></div>
      <nav className="t-squad-roster" style={{"--sq-count":ids.length} as CSSProperties} aria-label="Select squad member">
        {ids.map(id=>{
          const h=heroIds.find(x=>x===id),R=h?roles[h].Icon:PawPrint;
          return <button type="button" key={id} aria-pressed={unitId===id} aria-label={name(id)} onClick={()=>onChoose(id)} data-roster-unit={id}>
            <span className="t-sq-portrait">
              {id==="alpha"&&(identity.cosmetic?.confirmed||identity.equippedBattleSkinKey)?<CommanderPortrait fallbackUrl={portraits.alpha}/>:<IdentityImage src={h?portraits[h]:pet?.img} emptyIcon/>}
            </span>
            <span className="t-sq-card-name"><R size={13} aria-hidden/><b>{name(id)}</b></span>
            <small>{h?roles[h].short:"Companion"}</small>
            {unitId===id?<span className="t-sq-picked" aria-hidden><Check size={12}/></span>:null}
          </button>;
        })}
      </nav>
      <nav className="t-squad-direct" aria-label="Development destinations">
        <button type="button" onClick={()=>openAtlas(heroId??"alpha")}><BookOpen aria-hidden size={21}/><span><strong>SIGNAL ATLAS</strong><small>{points===null?"Hero skills & doctrine":`${points} unspent points`}</small></span><ChevronRight size={16} aria-hidden/></button>
        <button type="button" onClick={()=>openMastery(unitId)}><Medal aria-hidden size={21}/><span><strong>PACK MASTERY</strong><small>{unitId==="alpha"?"Career & companion mastery":"Milestones & alternatives"}</small></span><ChevronRight size={16} aria-hidden/></button>
      </nav>
      {!pet?<small className="t-sq-pet-note"><PawPrint size={14} aria-hidden/>Equip an owned PET to develop its Tactical Ops role.</small>:null}
    </header>
    {!ready?<div className="t-sq-unready" role="status">Progression is not ready. Refresh War Table before choosing a goal or changing your build.</div>:null}
    <article className="t-squad-unit" data-squad-unit={unitId}>
      <header className="t-sq-dossier-head"><div><div className="t-kicker"><RoleIcon size={14} aria-hidden/> {role.title}</div><h3>{name(unitId)}</h3></div>{advanced?<span className="t-sq-tag"><Sparkles size={13} aria-hidden/>{advanced}</span>:null}</header>
      {unitId!=="alpha"?<div className="t-sq-current" data-squad-stage>{state?squadStage(state,unitId):"Progression unavailable"}</div>:null}
      <p className="t-sq-role">{role.description}</p>
      {unitId==="alpha"&&state?.fieldOps?.fieldContracts?.enabled&&state.fieldOps.fieldContracts.sidegrade?<p className="t-sq-micro">Field loadout · {state.fieldOps.fieldContracts.selection==="reach-rend"?"Reach Rend":"Rend"} equipped. Change A2 in an existing Field Op Loadout.</p>:null}
      {mastery&&state?<CampaignRail record={record} state={state} unitId={unitId}/>:heroId==="alpha"?<div className="t-sq-commander" data-squad-stage>
        <Flag size={22} aria-hidden/><div><b>{state?squadStage(state,unitId):"Commander status unavailable"}</b>
        {state?.fieldOps?.commander?.nextRankAt?<><progress className="t-progress" aria-label="Commander rank points" value={Math.min(state.fieldOps.commander.progress,state.fieldOps.commander.nextRankAt)} max={state.fieldOps.commander.nextRankAt}/><small>{state.fieldOps.commander.progress}/{state.fieldOps.commander.nextRankAt} points toward next rank</small></>:<small>{state?.fieldOps?.commander?.rank===4?"Earned rank · career proofs remain separate":"Rank based on confirmed operations."}</small>}</div>
      </div>:null}
      {trade?<div className="t-sq-trade" aria-label="Next tactical alternative">
        <div className="t-sq-section-title"><span>TACTICAL UNLOCK</span><small>Alternative, not stacked</small></div>
        <b className="t-sq-unlock">{trade.title}</b>
        <div className="t-sq-changes">{trade.changes.map(c=><span key={c.text} className={c.down?"is-cost":"is-gain"}>{c.text}</span>)}</div>
        <p>{trade.meaning}</p>
      </div>:null}
      <div className="t-sq-objective" aria-label="Next objective">
        <div className="t-kicker"><Target size={14} aria-hidden/>{goal?"CURRENT OPPORTUNITY":upgrade?"NEXT BUILD DECISION":"CAREER INTEL"}</div>
        {goal?<><h4>{goalMission?.name}</h4><span className="t-sq-goal-meta">ADVANCED · {goal.label}</span><p>{["Field cross-training","Operational breadth","Permanent service"].includes(goal.label)?`Win this Advanced operation with ${name(unitId)} in your squad.`:goal.requirement}</p>
          <button type="button" className="t-btn t-btn-primary" onClick={()=>openGoal(goal)}>Review Advanced briefing <ChevronRight size={17} aria-hidden/></button></>:
          upgrade?<><h4>{getSkill(upgrade.skillId).name} · R{upgrade.rank}</h4><div className="t-sq-delta"><b>{upgrade.change}</b><small>1 Atlas point</small></div><button className="t-btn t-btn-primary" onClick={()=>openAtlas(heroId!,upgrade)}>Inspect upgrade <ChevronRight size={17} aria-hidden/></button></>:
          <p>{state&&ready?squadGoalUnavailable(state,unitId):"Refresh the War Table for an authoritative goal."}</p>}
        {goal?<small>Review your squad before deployment.</small>:null}
      </div>
      <div className="t-sq-section-title t-sq-build-head"><span>CORE KIT</span><small>{growth?.discipline?growth.discipline.toUpperCase():heroId?"Doctrine unselected":"Base companion kit"}</small></div>
      <div className="t-sq-skills" aria-label="Core abilities">{coreIds.map(id=>{
        const skill=resolveGrowthSkill(getSkill(id),growth),picture=tacticalActionImageForSkill(id);
        return <div className="t-sq-skill" key={id}>{picture?<img src={picture} alt="" loading="lazy"/>:<Crosshair size={22} aria-hidden/>}<b>{skill.name}</b></div>;
      })}</div>
      <p className="t-sq-micro">{heroId?"Check Loadout for exact range and cooldown.":"Tactical roles can replace the base second ability by operation; Pet Arena passives are separate."}</p>
      {mastery&&record.stage>=2?<div className="t-sq-spec"><Shield size={15} aria-hidden/><span><b>{mastery.trained.name}</b>{record.selected?` · ${mastery.options[record.selected].name}`:""}</span></div>:null}
      {goal&&upgrade?<button type="button" className="t-sq-atlas-preview" onClick={()=>openAtlas(heroId!,upgrade)}>
        <span><b>Atlas option · {getSkill(upgrade.skillId).name} R{upgrade.rank}</b><small>{upgrade.change} · 1 point</small></span><ChevronRight aria-hidden size={15}/>
      </button>:null}
    </article>
  </section>;
}
