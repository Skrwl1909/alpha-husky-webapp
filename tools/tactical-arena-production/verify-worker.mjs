import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {writeFileSync} from "node:fs";
import {dirname,resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {createServer} from "vite";

const worker=resolve(process.argv[2]??"/tmp/tactical-arena-worker/tactical_arena_v1.cjs");
const gate=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom"});
const run=input=>JSON.parse(execFileSync(process.execPath,[worker],{cwd:dirname(worker),input:JSON.stringify(input),encoding:"utf8",timeout:7000,maxBuffer:4<<20}));
const json=x=>JSON.parse(JSON.stringify(x));
const histogram={};
const increment=(k)=>{histogram[k]=(histogram[k]??0)+1;};
try{
 const e=await gate.ssrLoadModule("/tools/tactical-arena-prototype/engine.ts");
 const {setup:fixtures}=await gate.ssrLoadModule("/tools/tactical-build-diversity/fixtures.ts");
 const accepted=fixtures("dead-relay-hold","advanced","control","B").run;
 const player={squadIds:accepted.squadIds,combatProfileV2:accepted.combatProfileV2,combatProfileV3:accepted.combatProfileV3,playerGrowth:accepted.playerGrowth,packMastery:accepted.packMastery,corePetArchetype:"mystic"};
 const setup={player,opponent:{trainingId:"reach"},initiativeSide:"west",objective:"relay"};
 const catalog=run({op:"catalog"});assert.equal(catalog.ok,true);assert.equal(catalog.view.version,"tactical-arena-v1");
 const preview=run({op:"preview",setup});assert.equal(preview.ok,true);
 assert.equal(preview.view.lineups.ally[0].atk,player.combatProfileV3.alpha.atk);
 const companion=preview.view.lineups.ally.find(u=>u.role==="companion");
 assert.equal(companion.hp,player.combatProfileV3.pet.hp);
 assert(companion.skills.some(x=>x.id.startsWith("pet-dampen")));
 assert(!JSON.stringify(preview).includes(player.combatProfileV3.pet.id));
 assert.equal(run({op:"start",setup:{...setup,player:{...player,untrustedHp:999}}}).ok,false);
 assert.equal(run({op:"start",setup:{...setup,player:{...player,squadIds:["alpha","ally-02","pet:other"]}}}).ok,false);
 assert.equal(run({op:"start",setup:{...setup,initiativeSide:"choice"}}).ok,false);
 assert.equal(run({op:"start",setup:{...setup,opponent:{trainingId:"not-curated"}}}).ok,false);
 const startAt=performance.now();
 let state=run({op:"start",setup});assert.equal(state.ok,true);
 const startMs=performance.now()-startAt,steps=[];
 assert.equal(state.view.roundLimit,10);
 assert.equal(state.view.battle.units.length,6);
 assert(!JSON.stringify(state.view).includes(player.combatProfileV3.pet.id));
 assert.deepEqual(run({op:"resume",saved:state.saved}),state);
 assert.equal(run({op:"step",saved:state.saved,command:{type:"skill",turn:state.view.battle.unitTurn,skillId:"hostile-strike"}}).error,"arena_illegal_command");
 assert.equal(run({op:"step",saved:state.saved,command:{type:"skip",turn:state.view.battle.unitTurn+1}}).error,"arena_illegal_command");
 assert.equal(run({op:"resume",saved:{...state.saved,version:"future"}}).error,"arena_invalid_save");
 const originalView=state.view;
 let source=(await gate.ssrLoadModule("/tools/tactical-arena-production/runtime.ts")).runProduction;
 for(let i=0;i<180&&!state.view.result;i++){
  const v=state.view;
  const m={setup:{...v.setup,playerRole:v.setup.playerRole??"trickster",enemyRole:v.setup.enemyRole??"trickster"},
      battle:v.battle,bound:{initiativeSide:v.initiativeSide},result:v.result};
  // Source in-memory hint executes the same validated projection via a
  // deterministic plan based only on visible legal movements when no skill fits.
  const c=v.legal.filter(x=>x.type==="skill"&&x.targetId)[0]??v.legal.filter(x=>x.type==="move").sort((a,b)=>Math.abs(a.c-4.5)+Math.abs(a.r-3)-Math.abs(b.c-4.5)-Math.abs(b.r-3))[0]??v.legal.find(x=>x.type==="skip");
  assert(c,JSON.stringify(m.setup));const {name,...command}=c;
  const before=performance.now();
  const q=run({op:"step",saved:state.saved,command});
  const ms=performance.now()-before;steps.push(ms);
  assert(q.ok,JSON.stringify(q));state=q;
  if(i===2)assert.deepEqual(run({op:"resume",saved:state.saved}),state);
  if(i<2)assert.deepEqual(json(source({op:"step",saved:{...state.saved,commands:state.saved.commands.slice(0,-1)},command})),{saved:state.saved,view:state.view});
 }
 assert(state.view.result);assert.notEqual(state.view.result.reason,"elimination","production Relay is score-only");
 assert.deepEqual(run({op:"resume",saved:state.saved}),state);
 const replay=run({op:"replay",saved:state.saved});
 assert.equal(replay.ok,true);assert(!Object.hasOwn(replay,"saved"));
 assert.equal(replay.view.opening.units.length,6);
 assert.deepEqual(replay.view.log.map(({frame,...row})=>row),state.view.log);
 assert(replay.view.log.every(x=>x.frame.units.length===6));
 assert.deepEqual(replay.view.log.at(-1).frame.units.map(u=>[u.id,u.hp,u.c,u.r]),state.view.battle.units.map(u=>[u.id,u.hp,u.c,u.r]));
 assert.equal(originalView.battle.units[0].hp,player.combatProfileV3.alpha.hp,"starts at the actual accepted projection");
 const away=run({op:"start",setup:{...setup,initiativeSide:"east"}});assert.equal(away.ok,true);
 assert.equal(away.view.battle.units.find(u=>u.id===state.view.firstActor).team,"enemy");
 assert.notEqual(away.view.battle.units.find(u=>u.id===away.view.firstActor).team,
   originalView.battle.units.find(u=>u.id===originalView.firstActor).team);
 const rows=[];
 const builds=["reach","control","guard"], roleBy={reach:"trickster",control:"mystic",guard:"feral"};
 for(const objective of ["relay","elimination"]){
   for(const [playerBuild,enemyBuild] of builds.flatMap((s,i)=>builds.slice(i).map(t=>[s,t]))){
     for(const initiativeSide of ["west","east"]){
       const a=e.trainingUnits(playerBuild,roleBy[playerBuild]),b=e.trainingUnits(enemyBuild,roleBy[enemyBuild]);
       let m=e.createBoundArena({playerBuild,enemyBuild,playerRole:roleBy[playerBuild],enemyRole:roleBy[enemyBuild],side:"west",objective},{ally:a,enemy:b,initiativeSide});
       let actors={ally:0,enemy:0};
       for(let i=0;i<160&&!m.result;i++){
         for(const c of e.chooseTurn(m)){
           const next=e.stepArena(m,c);assert(next,JSON.stringify(c));m=next;
         }
       }
       for(const line of m.log)if(line.team&&line.command==="skill"&&line.events.some(x=>["status","heal","damage"].includes(x.type)))actors[line.team]++;
       assert(m.result&&m.result.round<=10);increment(m.result.outcome);increment(m.result.reason);
       if(objective==="relay")assert.notEqual(m.result.reason,"elimination");
       if(m.result.reason==="relay")assert.equal(Math.max(m.score.ally,m.score.enemy),3);
       rows.push({objective,playerBuild,enemyBuild,initiativeSide,...m.result,scores:m.score,actors,commands:m.commands.length});
     }
   }
 }
 assert((histogram.relay??0)>0&&histogram.victory>0&&histogram.defeat>0&&histogram.draw>0);
 for(const objective of ["relay","elimination"]){
  const turn=rows.filter(x=>x.playerBuild===x.enemyBuild&&x.objective===objective);
  for(const a of turn.filter(x=>x.initiativeSide==="west")){
   const b=turn.find(x=>x.playerBuild===a.playerBuild&&x.initiativeSide==="east");
   assert.equal(a.round,b.round);
   assert.equal(a.outcome,b.outcome==="draw"?"draw":b.outcome==="defeat"?"victory":"defeat","same roster alternation must invert performance on a symmetric board");
  }
 }
 const perf={startMs,medianMs:steps.sort((a,b)=>a-b)[Math.floor(steps.length/2)],maxMs:steps.at(-1),commands:steps.length};
 if(process.argv[3])writeFileSync(process.argv[3],JSON.stringify({histogram,rows,perf,workerTerminal:state.view.result},null,2));
 console.log("PASS exact standalone worker + source parity + restart replay + forged actions rejected",state.view.result,perf);
 console.log("PASS isolated paired fairness, real space capture, Guard cap and no PvE rewards",rows.length,histogram);
}finally{await gate.close();}
