/** Isolated Tactical Ops experiment. The UI cannot submit a unit list or battle state. */
import { setup as existingBuild } from "../tactical-build-diversity/fixtures";
import { stepCampaign } from "../../tactical-ops-src/combat/campaignAuthority";
import { advanceToNext } from "../../tactical-ops-src/combat/battle";
import { legalAlliedAction } from "../../tactical-ops-src/combat/recoverAuthority";
import { selectAcceptedBattleRules, GRID_COLS, GRID_ROWS, type BattleState, type BattleEvent, type CombatUnit, type Team } from "../../tactical-ops-src/combat/types";
import { getStatusSequence, resetStatusSeq } from "../../tactical-ops-src/combat/effects";
import { availableSkills } from "../../tactical-ops-src/combat/skills";
import { skillNeedsTargetPick } from "../../tactical-ops-src/combat/targeting";
import { reachableCells } from "../../tactical-ops-src/combat/movement";
import { TACTICAL_VNEXT_RULESET } from "../../tactical-ops-src/combat/intentContract";

export const catalog = {
  builds:[
    {id:"reach",name:"Reach",summary:"Howler + CNC + companion. Invests in extended reach and ranged pressure."},
    {id:"control",name:"Control",summary:"Howler + CNC + companion. Turns tempo debuffs into safer activations."},
    {id:"guard",name:"Guard",summary:"Howler + Shadow + companion. Trades CNC's pressure for MEND and protection."},
  ],
  roles:[
    {id:"feral",name:"Feral",summary:"BRACE: bite and guard your companion."},
    {id:"trickster",name:"Trickster",summary:"HAMSTRING: slow an enemy's initiative."},
    {id:"mystic",name:"Mystic",summary:"DAMPEN: lower the target's attack."},
  ],
  objectives:[
    {id:"elimination",name:"Elimination",summary:"Defeat all opponents. Stalemate after 12 rounds is a draw."},
    {id:"relay",name:"Relay Control",summary:"At the end of a round, have more units on the six central tiles than your opponent to score. First to 3; elimination also wins."},
  ],
};
type Build="reach"|"control"|"guard";
type Role="feral"|"trickster"|"mystic";
type Objective="elimination"|"relay";
export type Side="west"|"east";
export type ArenaSetup={playerBuild:Build;enemyBuild:Build;playerRole:Role;enemyRole:Role;objective:Objective;side:Side};
type Action={type:"move";c:number;r:number}|{type:"skill";skillId:string;targetId?:string}|{type:"skip"};
export type ArenaCommand=Action & {turn:number};
type ReplayFrame={activeId:string|null;units:{id:string;c:number;r:number;hp:number;maxHp:number;defeated:boolean;statuses:{type:string;duration:number}[]}[];score:{ally:number;enemy:number}};
type Log={actorId:string|null;team:Team|null;turn:number;round:number;command:Action["type"]|"advance"|"score";skillId?:string;events:BattleEvent[];frame?:ReplayFrame};
export type ArenaMatch={
  setup:ArenaSetup; battle:BattleState; commands:ArenaCommand[]; log:Log[];
  score:{ally:number;enemy:number}; result:null|{outcome:"victory"|"defeat"|"draw";reason:"elimination"|"relay"|"time"|"no-squads";round:number};
  firstActor:string|null; statusSequence:number;
  bound?: {initiativeSide:Side;opening?:ReplayFrame};
};
const CAP=12, BOUND_CAP=10, TARGET=3;
const templates=new Map<string,{battle:BattleState;units:CombatUnit[]}>();
function template(build:Build,role:Role){
  const key=build+":"+role;
  let t=templates.get(key);
  if(!t){
    const {run,spent}=existingBuild("dead-relay-hold","advanced",build,"B");
    if(spent!==12)throw Error("Unexpected QA Atlas budget");
    if(build==="guard")run.squadIds=run.squadIds.map(id=>id==="ally-02"?"ally-03":id);
    const b=stepCampaign(run,undefined,undefined,undefined,undefined,role)!.battle;
    const units=b.units.filter(u=>u.team==="ally");
    if(units.length!==3)throw Error("Arena requires three deployed units");
    t={battle:b,units};
    templates.set(key,t);
  }
  return t;
}

export function previewArena(raw:unknown){
  const setup=validate(raw);
  const side=(build:Build,role:Role)=>template(build,role).units.map(u=>({
    name:u.role==="companion"?"Companion":u.name,role:u.role,hp:u.maxHp,atk:u.atk,def:u.def,spd:u.spd,move:u.move,
    discipline:u.growth?.discipline??null,
    skills:availableSkills(template(build,role).battle,u).map(s=>({id:s.id,name:s.name,slot:s.slot,desc:s.desc})),
  }));
  return {ally:side(setup.playerBuild,setup.playerRole),enemy:side(setup.enemyBuild,setup.enemyRole)};
}

function validate(raw:unknown):ArenaSetup {
  if(!raw||typeof raw!=="object")throw Error("invalid_arena_setup");
  const s=raw as ArenaSetup;
  if(Object.keys(s).sort().join(",")!=="enemyBuild,enemyRole,objective,playerBuild,playerRole,side" ||
      !catalog.builds.some(b=>b.id===s.playerBuild)||!catalog.builds.some(b=>b.id===s.enemyBuild)||
      !catalog.roles.some(a=>a.id===s.playerRole)||!catalog.roles.some(a=>a.id===s.enemyRole)||
      !catalog.objectives.some(a=>a.id===s.objective)||!(s.side==="west"||s.side==="east"))throw Error("invalid_arena_setup");
  return {...s};
}
function isZone(u:{c:number;r:number}){return (u.c===4||u.c===5)&&u.r>=2&&u.r<=4;}
function active(b:BattleState){return b.units.find(u=>u.id===b.activeId);}
function actions(b:BattleState,withMove=true):ArenaCommand[]{
  const u=active(b);
  if(!u||u.defeated||u.hasActed||b.outcome!=="ongoing")return [];
  const turn=b.unitTurn;
  return [
    ...(!u.hasMoved&&withMove?reachableCells(u,b.units).map(x=>({type:"move" as const,c:x.c,r:x.r,turn})):[]),
    ...availableSkills(b,u).filter(a=>a.ready).flatMap(a=>skillNeedsTargetPick(a)
      ?a.targets.map(targetId=>({type:"skill" as const,skillId:a.id,targetId,turn}))
      :[{type:"skill" as const,skillId:a.id,turn}]),
    {type:"skip",turn},
  ];
}
function inActorPerspective(b:BattleState):BattleState {
  return {...b,units:b.units.map(u=>({...u,team:u.team==="ally"?"enemy":"ally"}))};
}
/** Campaign code owns the legality checks and skill effects for both sides.
 * Execute the snapshot AI's action in its own ally perspective, so Pack Link,
 * Blood Scent and build rules don't silently stop working for the away team. */
const arenaRelayObjective = {type:"BOSS",targetId:"arena-relay-score-only"} as const;
function apply(b:BattleState,cmd:ArenaCommand,strictRelay=false){
  const actor=active(b);
  if(!actor||cmd.turn!==b.unitTurn)return null;
  const ai=actor.team==="enemy";
  const own=ai?inActorPerspective(b):b;
  const act=legalAlliedAction(strictRelay?{...own,objective:arenaRelayObjective}:own,cmd);
  if(!act)return null;
  let state=strictRelay?{...act.state,objective:null}:act.state;
  if(ai){
    state=inActorPerspective(state);
    state={
      ...state, outcome:state.outcome==="victory"?"defeat":state.outcome==="defeat"?"victory":"ongoing",
      damageTaken:b.damageTaken+act.events.filter(e=>e.type==="damage"&&state.units.some(u=>u.id===e.unitId&&u.team==="ally")).reduce((a,e)=>a+(e.amount??0),0),
      hostilesEliminated:state.units.filter(u=>u.team==="enemy"&&u.defeated).length,
      healingActions:b.healingActions,
      results:null,
    };
  }
  // Even internal arena frames never expose a PvE reward calculation.
  if(state.results)state={...state,results:null};
  return {state,events:act.events};
}

function finish(m:ArenaMatch,outcome:"victory"|"defeat"|"draw",reason:"elimination"|"relay"|"time"|"no-squads"){
  m.result={outcome,reason,round:m.battle.round};
  m.battle={...m.battle,activeId:null,mode:"locked",results:null};
}
function check(m:ArenaMatch){
  if(m.battle.outcome!=="ongoing")finish(m,m.battle.outcome,"elimination");
}
function capture(m:ArenaMatch):ReplayFrame{
  return {activeId:m.battle.activeId,score:{...m.score},units:m.battle.units.map(u=>({id:u.id,c:u.c,r:u.r,hp:u.hp,maxHp:u.maxHp,defeated:u.defeated,statuses:u.statuses.map(s=>({type:s.type,duration:s.duration}))}))};
}
function write(m:ArenaMatch,actor:CombatUnit|undefined,command:Log["command"],events:BattleEvent[],skillId?:string){
  m.log.push({actorId:actor?.id??null,team:actor?.team??null,turn:m.battle.unitTurn,round:m.battle.round,command,events, ...(skillId?{skillId}:{}),...(m.bound?{frame:capture(m)}:{})});
}
function next(m:ArenaMatch){
  if(m.result)return;
  const b=m.battle;
  if(b.actionsLeftInRound<=0){
    if(m.setup.objective==="relay"){
      const inZone=b.units.filter(u=>!u.defeated&&isZone(u));
      const delta=inZone.reduce((n,u)=>n+(u.team==="ally"?1:-1),0);
      if(delta){
        const side=delta>0?"ally":"enemy";
        m.score[side]++;
        write(m,undefined,"score",[{type:"ticker",text:`${side==="ally"?"Your squad":"Opponent"} secured the relay · ${m.score[side]}/${TARGET}`}]);
        if(m.score[side]===TARGET){finish(m,side==="ally"?"victory":"defeat","relay");return;}
      }
    }
    if(b.round>=(m.bound?BOUND_CAP:CAP)){
      const score=m.score.ally-m.score.enemy;
      finish(m,score>0?"victory":score<0?"defeat":"draw","time");return;
    }
  }
  const scoreOnly=!!m.bound&&m.setup.objective==="relay";
  // The shared PvE scheduler only treats the local ally side as a surviving
  // squad. Advance with the surviving side in ally perspective when necessary.
  const mirror=scoreOnly&&!b.units.some(u=>u.team==="ally"&&!u.defeated);
  const projected=mirror?inActorPerspective(b):b;
  const step=advanceToNext(scoreOnly?{...projected,objective:arenaRelayObjective}:projected);
  if(mirror)step.state=inActorPerspective(step.state);
  if(scoreOnly)step.state={...step.state,objective:null};
  if(!step.state.activeId&&step.state.outcome==="ongoing")throw Error("arena_initiative_stalled");
  m.battle=step.state.results?{...step.state,results:null}:step.state;
  m.firstActor??=step.state.activeId;
  if(step.events.length)write(m,active(step.state),"advance",step.events);
  if(scoreOnly&&m.battle.outcome!=="ongoing"){
    // A bleed tick may remove the active squad's final unit. That terminal
    // signal is from PvE, not an Arena objective; spend that activation only.
    if(!m.battle.units.some(u=>!u.defeated)){finish(m,"draw","no-squads");return;}
    m.battle={...m.battle,outcome:"ongoing",activeId:null,mode:"locked",results:null};
    next(m);return;
  }
  check(m);
}

const dist=(a:{c:number;r:number},b:{c:number;r:number})=>Math.max(Math.abs(a.c-b.c),Math.abs(a.r-b.r));
type Style="pressure"|"hold"|"tempo";
const styles:Record<Build,Style>={reach:"pressure",control:"tempo",guard:"hold"};
/** Architecture-only AI: explore legal move+action pairs on the same side-specific
 * engine. Heuristic never fabricates an attack, debuff, heal or miss. */
export function chooseTurn(m:ArenaMatch,style?:Style,ignoreSkills=false):ArenaCommand[]{
  const b=m.battle,u=active(b);
  if(!u||m.result)return [];
  const selected=style??styles[u.team==="ally"?m.setup.playerBuild:m.setup.enemyBuild];
  const enemies=b.units.filter(v=>v.team!==u.team&&!v.defeated);
  const visible=b.units.filter(v=>v.team===u.team&&!v.defeated&&v.id!==u.id);
  const sequence=getStatusSequence();
  let best:{score:number;key:string;commands:ArenaCommand[]}|null=null;
  const startMoves=[null,...actions(b).filter(c=>c.type==="move")];
  const strictRelay=!!m.bound&&m.setup.objective==="relay";
  try {
    for(const prior of startMoves){
      const moved=prior?apply(b,prior,strictRelay)?.state:b;
      if(!moved)continue;
      const here=active(moved)!;
      const away=enemies.length?Math.min(...enemies.map(e=>dist(e,here))):0;
      const relDist=Math.min(dist(here,{c:4,r:2}),dist(here,{c:5,r:2}),dist(here,{c:4,r:3}),dist(here,{c:5,r:3}),dist(here,{c:4,r:4}),dist(here,{c:5,r:4}));
      let position= m.setup.objective==="relay"
        ? (isZone(here)?24: -relDist*5)-away
        : -away*3;
      if(selected==="hold"&&here.hp<here.maxHp/2)position+=Math.min(away,3)*4;
      if(selected==="hold"&&visible.some(e=>dist(e,here)<=2))position+=4;
      if(strictRelay){
        const foeZone=enemies.filter(isZone).length, ownZone=visible.filter(isZone).length;
        const control=isZone(here)&&ownZone<foeZone+1;
        position+=(isZone(here)?(control?22:5):0) - relDist*4;
      }
      if(prior)position-=0.15;
      for(const cmd of actions(moved,false)){
        if(ignoreSkills&&cmd.type==="skill")continue;
        resetStatusSeq(sequence);
        const candidate=apply(moved,cmd,strictRelay);
        if(!candidate)continue;
        let score=position,hit=0;
        for(const ev of candidate.events){
          const target=moved.units.find(x=>x.id===ev.unitId);
          if(!target)continue;
          if(target.team!==u.team){
            if(ev.type==="damage"){score+=(ev.amount??0)*(selected==="pressure"?1.35:1);hit++;}
            if(ev.type==="defeat")score+=m.setup.objective==="relay"&&isZone(target)?62:45;
            if(ev.type==="status"&&!target.defeated){score+=selected==="tempo"?13:5;hit++;}
          }else{
            if(ev.type==="heal"){score+=(ev.amount??0)*(selected==="hold"?1.4:.85);hit++;}
            if(ev.type==="status"){score+=selected==="hold"?5:2;hit++;}
          }
        }
        if(cmd.type==="skill"&&hit===0)score-=12;
        // Reflect coordinates to mover-local west space before breaking ties.
        // This removes longitude bias from the planner without changing the
        // game's existing deterministic initiative tie rule.
        const west=u.team==="ally"?m.setup.side==="west":m.setup.side==="east";
        const key=`${prior?String(west?here.c:GRID_COLS-1-here.c).padStart(2,"0")+`:${here.r}`:"--"}:${cmd.type}${cmd.type==="skill"?":"+cmd.skillId+":"+(cmd.targetId??"").split(":")[1]:""}`;
        if(!best||score>best.score||score===best.score&&key<best.key)best={score,key,commands:[...(prior?[prior]:[]),cmd]};
      }
    }
  } finally {resetStatusSeq(sequence);}
  return best?.commands??[{type:"skip",turn:b.unitTurn}];
}
function accept(m:ArenaMatch,c:ArenaCommand){
  const before=active(m.battle);
  const res=apply(m.battle,c,!!m.bound&&m.setup.objective==="relay");
  if(!res)return false;
  m.battle=res.state;
  write(m,before,c.type,res.events,c.type==="skill"?c.skillId:undefined);
  check(m);
  if(c.type!=="move")next(m);
  return true;
}
function driveOpponent(m:ArenaMatch){
  for(let i=0;!m.result&&active(m.battle)?.team==="enemy";i++){
    if(i>64)throw Error("arena_enemy_activation_cap");
    for(const c of chooseTurn(m))if(!accept(m,c))throw Error("arena_ai_illegal");
  }
}
function buildArena(raw:unknown,bound?: {ally:CombatUnit[];enemy:CombatUnit[];initiativeSide:Side}){
  const setup=validate(raw);
  const own=bound?{units:bound.ally}:template(setup.playerBuild,setup.playerRole);
  const other=bound?{units:bound.enemy}:template(setup.enemyBuild,setup.enemyRole);
  selectAcceptedBattleRules({rulesetVersion:TACTICAL_VNEXT_RULESET});
  if(GRID_COLS!==10||GRID_ROWS!==7)throw Error("unexpected_arena_grid");
  resetStatusSeq(0);
  const units=[...own.units.map(u=>[u,"ally"] as const),...other.units.map(u=>[u,"enemy"] as const)].map(([original,team],i)=>{
    const u=structuredClone(original);
    const west=team==="ally"?setup.side==="west":setup.side==="east";
    const index=i%3;
        const preferred=west===(bound?.initiativeSide!=="east");
    return {...u,id:`${preferred?"0":"1"}:${index}`,
      defId:bound&&u.role==="companion"?"pet:companion":u.defId,
      name:!bound&&u.role==="companion"?"Companion":u.name,
      team:team as Team,c:west?1:GRID_COLS-2,r:2+index,hp:u.maxHp,defeated:false,
      statuses:[],cooldowns:Object.fromEntries(u.skillIds.map(s=>[s,0])),
      meter:0,hasActed:false,hasMoved:false,packLinkUsed:undefined,bloodScentUsed:undefined,
      gearOffenseCarryV31:0,gearGuardCarryV31:0,archetype:undefined};
  });
  const b:BattleState={units,activeId:null,inspectId:null,actionSkillId:null,mode:"idle",round:1,unitTurn:0,
      actionsLeftInRound:units.length,outcome:"ongoing",damageTaken:0,healingActions:0,
      hostilesEliminated:0,results:null,objective:null,directive:null,reinforcement:null,signalCarrierId:null,routingTraceAcquired:false,seed:1};
  return {setup,battle:b,commands:[],log:[],score:{ally:0,enemy:0},result:null,firstActor:null,statusSequence:0,...(bound?{bound:{initiativeSide:bound.initiativeSide}}:{})} as ArenaMatch;
}
export function createArena(setup:unknown){
  const m=buildArena(setup);
  next(m);driveOpponent(m);
  m.statusSequence=getStatusSequence();
  return m;
}
/** Server-only entry point: accepted combat projections have already been bound to the roster. */
export function createBoundArena(setup:unknown,bound:{ally:CombatUnit[];enemy:CombatUnit[];initiativeSide:Side}){
  if(bound.ally.length!==3||bound.enemy.length!==3||!["west","east"].includes(bound.initiativeSide))throw Error("invalid_bound_arena");
  const m=buildArena(setup,bound);
  m.bound!.opening=capture(m);
  next(m);driveOpponent(m);
  m.statusSequence=getStatusSequence();
  return m;
}
export function trainingUnits(build:Build,role:Role){
  return structuredClone(template(build,role).units).map(u=>u.role==="companion"?{...u,name:role==="feral"?"Training Feral":role==="mystic"?"Training Mystic":"Training Trickster",sprite:"",portrait:""}:u);
}
function normalized(raw:unknown):ArenaCommand|null {
  if(!raw||typeof raw!=="object")return null;
  const o=raw as ArenaCommand;
  if(!Number.isInteger(o.turn)||o.turn<1)return null;
  const keys=Object.keys(o).sort().join(",");
  if(o.type==="skip"&&keys==="turn,type")return {type:"skip",turn:o.turn};
  if(o.type==="move"&&keys==="c,r,turn,type"&&Number.isInteger(o.c)&&Number.isInteger(o.r))return {type:o.type,c:o.c,r:o.r,turn:o.turn};
  if(o.type==="skill"&&typeof o.skillId==="string"&&(keys==="skillId,turn,type"||keys==="skillId,targetId,turn,type"&&typeof o.targetId==="string"))
    return {type:o.type,skillId:o.skillId,turn:o.turn,...(o.targetId===undefined?{}:{targetId:o.targetId})};
  return null;
}
export function stepArena(old:ArenaMatch,raw:unknown):ArenaMatch|null {
  if(old.result||active(old.battle)?.team!=="ally")return null;
  const cmd=normalized(raw);
  if(!cmd||cmd.turn!==old.battle.unitTurn)return null;
  selectAcceptedBattleRules({rulesetVersion:TACTICAL_VNEXT_RULESET});
  resetStatusSeq(old.statusSequence);
  const m={...old,commands:[...old.commands,cmd],log:[...old.log],score:{...old.score}};
  if(!accept(m,cmd))return null;
  if(cmd.type!=="move")driveOpponent(m);
  m.statusSequence=getStatusSequence();
  return m;
}
export function resumeArena(snapshot:{setup:unknown;commands:unknown[]}){
  if(!snapshot||!Array.isArray(snapshot.commands)||snapshot.commands.length>576)throw Error("invalid_arena_replay");
  let state=createArena(snapshot.setup);
  for(const command of snapshot.commands){
    const advanced=stepArena(state,command);
    if(!advanced)throw Error("invalid_arena_replay_command");
    state=advanced;
  }
  return state;
}
export function viewArena(m:ArenaMatch){
  const u=active(m.battle);
  const legal=(!m.result&&u?.team==="ally"?actions(m.battle):[]).map(command=>({
    ...command,name:command.type==="skill"?availableSkills(m.battle,u!).find(s=>s.id===command.skillId)?.name??command.skillId:command.type==="skip"?"Hold":"Move"
  }));
  return {setup:m.setup,battle:m.battle,legal,log:m.log,score:m.score,result:m.result,firstActor:m.firstActor,initiativeSide:m.bound?.initiativeSide,roundLimit:m.bound?BOUND_CAP:CAP,zone:m.setup.objective==="relay"?[{c:4,r:2},{c:5,r:2},{c:4,r:3},{c:5,r:3},{c:4,r:4},{c:5,r:4}]:[],cols:GRID_COLS,rows:GRID_ROWS};
}
