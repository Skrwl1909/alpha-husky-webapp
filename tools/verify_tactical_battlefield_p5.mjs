import assert from 'node:assert/strict';
import {createServer} from 'vite';
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom'});
try {
 const load=p=>server.ssrLoadModule('/tactical-ops-src/'+p+'.ts');
 const [ui,eng,types,intent,scheduler,skills,fx,identity,consequence]=await Promise.all(['ui/battlePresentation','combat/battle','combat/types','combat/intentContract','combat/intentScheduler','combat/skills','ui/combatFxAtlas','ui/combatIdentity','ui/combatConsequences'].map(load));
 types.selectAcceptedBattleRules({rulesetVersion:intent.TACTICAL_VNEXT_RULESET});
 let b=eng.createBattle(null,[{id:'alpha',defId:'alpha',c:1,r:1},{id:'ally-02',defId:'ally-02',c:1,r:2},{id:'ally-03',defId:'ally-03',c:1,r:3},{id:'h3',defId:'hostile',c:3,r:2}]);
 b={...b,activeId:'alpha',mode:'selected',unitTurn:3};
 const enemy=b.units.find(u=>u.id==='h3'),alpha=b.units.find(u=>u.id==='alpha');
 const plan=intent.announceIntent({id:'p5-proof',enemyId:enemy.id,kind:'ATTACK',targetUnitId:alpha.id,targetTile:{c:alpha.c,r:alpha.r},impactTiles:[{c:alpha.c,r:alpha.r}],predictedEffect:'Test locked strike',warnsOnUnitTurn:3,resolvesOnUnitTurn:4,responses:['REPOSITION','DISRUPT'],fallbackPolicy:'CANCEL'},b).plan;
 const input={battle:b,busy:false,activeRulesetVersion:intent.TACTICAL_VNEXT_RULESET,threats:[],combatMoment:null,combatFx:[],consequences:[],floats:[],banner:null,mission:null};
 const derive=(x={})=>ui.deriveBattlePresentation({...input,...x});
 const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
 freeze(input);assert.equal(derive().mode,'READ');assert.deepEqual(derive(),derive(),'deterministic pure result');
 assert.equal(derive({threats:[plan],activeRulesetVersion:null}).mode,'READ','V1 fails closed even if stale threats exist');
 assert.equal(derive({threats:[plan]}).mode,'REACT');
 const marked={...b,objective:{type:'RECOVER',terminal:{c:3,r:1},completed:false}};
 const canonical=freeze({...input,battle:marked});
 for(const [deadAirPhase,objective,detail] of [
   ['inspect','Inspect the terminal','Reach and inspect the terminal.'],
   ['pickup','Recover the key','Move onto the key tile to recover it.'],
   ['extract','Extract the bearer','Move the key bearer onto the extraction tile.'],
 ]){
   const p=ui.deriveBattlePresentation({...canonical,deadAirPhase});
   assert.equal(p.mode,'READ');
   assert.equal(p.objective,objective);
   assert.equal(p.detail,detail);
   assert.equal(ui.deriveBattlePresentation({...canonical,deadAirPhase,threats:[plan]}).mode,'REACT',
     'confirmed threat still has priority over Dead Air guidance');
   assert.equal(ui.deriveBattlePresentation({...canonical,battle:{...marked,mode:'targeting',actionSkillId:'alpha-strike'},deadAirPhase}).mode,'TARGET');
 }
 assert.deepEqual(canonical.battle.objective,{type:'RECOVER',terminal:{c:3,r:1},completed:false},
   'Dead Air never rewrites the worker snapshot');
 const targeting={...b,mode:'targeting',actionSkillId:'alpha-strike'};
 assert.equal(derive({battle:targeting}).mode,'TARGET');
 const combined=derive({battle:targeting,threats:[plan]});assert.equal(combined.mode,'REACT');assert(combined.targeting);assert.deepEqual(combined.targetIds,skills.availableSkills(targeting,alpha)[0].targets);
 assert.equal(derive({battle:{...b,outcome:'victory'},threats:[plan]}).threats.length,0,'engine-finished battle ends danger');assert.equal(derive({busy:true}).interactive,false);assert.equal(derive({busy:true,threats:[plan]}).threats.length,1,'busy never clears threat');
 const travel=fx.fx('alpha_strike',1,enemy.id);assert.equal(derive({busy:true,combatFx:[travel]}).mode,'WAIT','travel alone is not impact proof');
 assert.equal(derive({busy:true,floats:[{unitId:enemy.id,text:'-7',kind:'dmg'}]}).mode,'RESOLVE');
 assert.equal(derive({busy:true,floats:[{unitId:alpha.id,text:'+7',kind:'heal'}]}).result,'HEAL +7 · ALPHA');
 assert.equal(derive({busy:true,consequences:[{id:1,unitId:enemy.id,kind:'counter',label:'SIGNAL BROKEN'}]}).result,'INTERRUPTED · enemy intent canceled');
 assert.equal(derive({combatFx:[fx.fx('cnc_pressure',1),fx.fx('cnc_interrupt',2)]}).primaryFx.length,1,'interrupt owns primary atlas');
 assert.equal(derive({combatFx:[fx.fx('cnc_pressure',1),fx.fx('cnc_interrupt',2)]}).primaryFx[0].durationMs,720,'primary interrupt retains scheduled pressure contact budget');
 assert.equal(derive({combatFx:[]}).showFallbackMasterFx,false,'no delayed second burst after atlas retirement');
 // Capability must agree with actual engine control cancellation, including mastery IDs.
 for(const discipline of ['disruptor','pursuer']) for(const cd of [0,2]) {
  let state={...b,activeId:'ally-02',units:b.units.map(u=>u.id==='ally-02'?{...u,c:enemy.c-1,r:enemy.r,growth:{heroId:'ally-02',discipline,ranks:{}},cooldowns:{'u02-suppress':cd}}:u)};
  const p=derive({battle:state,threats:[plan]});assert.equal(p.interruptTargetIds.includes(enemy.id),discipline==='disruptor'&&cd===0);
  if(cd===0){const result=eng.trySkill(state,'u02-suppress',enemy.id);assert(result.ok);const canceled=scheduler.interruptLockedThreatAfterControl({...scheduler.emptyThreatCycle(),pending:[{plan,action:{type:'skill',skillId:'hostile-strike',targetId:'alpha'}}]},state,result.state,'ally-02',enemy.id,'u02-suppress',result.events);assert.equal(canceled.interrupted,p.interruptTargetIds.includes(enemy.id));}
 }
 // Counterplay A/B: identical state and skill, only the legal recipient varies.
 let fork=eng.createBattle(null,[{id:'alpha',defId:'alpha',c:1,r:1},{id:'cnc',defId:'ally-02',c:2,r:1},{id:'lock',defId:'hostile',c:1,r:2},{id:'other',defId:'hostile',c:3,r:2}]);
 fork=freeze({...fork,activeId:'cnc',mode:'targeting',actionSkillId:'u02-suppress',unitTurn:9,units:fork.units.map((u,i)=>({...u,c:[1,2,1,3][i],r:[1,1,2,2][i],...(u.id==='cnc'?{growth:{heroId:'ally-02',discipline:'disruptor',ranks:{}}}:{})}))});
 const locked=intent.announceIntent({id:'fork-lock',enemyId:'lock',kind:'ATTACK',targetUnitId:'alpha',targetTile:{c:1,r:1},impactTiles:[{c:1,r:1}],predictedEffect:'Strike',warnsOnUnitTurn:8,resolvesOnUnitTurn:10,responses:['DISRUPT','REPOSITION'],fallbackPolicy:'CANCEL'},{...fork,unitTurn:8}).plan;
 const cycle=freeze(scheduler.markAlliedReaction({...scheduler.emptyThreatCycle(),pending:[{plan:locked,action:{type:'skill',skillId:'hostile-strike',targetId:'alpha'}}]},fork));
 const clue=derive({battle:fork,threats:[locked]});
 assert(clue.targetIds.includes('lock')&&clue.targetIds.includes('other'));
 assert.deepEqual(clue.aimedInterruptTargets,['lock']);
 assert.deepEqual([...clue.interruptActions.keys()],['u02-suppress']);
 assert.deepEqual(derive({battle:{...fork,actionSkillId:'u02-shot'},threats:[locked]}).aimedInterruptTargets,[]);
 assert.equal(derive({battle:fork,threats:[locked],busy:true}).interruptActions.size,0);
 const distant={...fork,mode:'selected',actionSkillId:null,units:fork.units.map(u=>u.id==='cnc'?{...u,c:5,r:2}:u)};
 const beforeStep=derive({battle:distant,threats:[locked]});
 assert.equal(beforeStep.interruptActions.size,0,'source beyond current Pressure range');
 const advance=eng.tryMove(distant,4,2);
 assert(advance.ok,'one legal step into Pressure range');
 assert.deepEqual(derive({battle:advance.state,threats:[locked]}).interruptActions.get('u02-suppress'),['lock']);
 assert.equal(derive({battle:{...fork,units:fork.units.map(u=>u.id==='alpha'?{...u,c:0,r:0}:u)},threats:[locked]}).interruptActions.size,0,'canceled fixed lock is never advertised');

 assert.equal(derive({battle:fork,threats:[locked],activeRulesetVersion:null}).interruptActions.size,0);
 assert.equal(derive({battle:fork,threats:[{...locked,responses:['REPOSITION']}]}).interruptActions.size,0);
 const startHp=fork.units.find(u=>u.id==='alpha').hp;
 const outcomes=[];
 for(const target of ['lock','other']){
   const chosen=eng.trySkill(fork,'u02-suppress',target);
   assert(chosen.ok&&chosen.events.some(e=>e.type==='status'&&e.unitId===target),target+' receives confirmed status');
   const canceled=scheduler.interruptLockedThreatAfterControl(cycle,fork,chosen.state,'cnc',target,'u02-suppress',chosen.events);
   const reacted=scheduler.resolveEnemyThreat(canceled.cycle,{...chosen.state,activeId:'lock',unitTurn:10});
   outcomes.push({target,interrupted:canceled.interrupted,allyHp:reacted.state.units.find(u=>u.id==='alpha').hp,ledger:reacted.cycle.ledger.map(e=>[e.type,e.reason??null])});
 }
 assert.equal(outcomes[0].interrupted,true);assert.equal(outcomes[0].allyHp,startHp);
 assert.equal(outcomes[1].interrupted,false);assert(outcomes[1].allyHp<startHp);
 assert(outcomes[1].ledger.some(([type])=>type==='threat_resolved'));
 console.log('COUNTERPLAY_FORK_PASS',JSON.stringify({startHp,outcomes}));
 // Engine-owned cancellation: remove exactly one plan, retain every other tile.
 const second={...plan,id:'second',enemyId:'h3'};
 const both=derive({threats:[plan,second]});assert.equal(both.threats.length,2);assert.equal(derive({threats:[second]}).threats[0].id,'second');assert.equal(derive().danger.size,0);
 const guard={...alpha,statuses:[{type:'GUARD'}]};assert.equal(consequence.confirmedHitConsequence({type:'damage',unitId:guard.id,amount:1},[guard],{[guard.id]:guard.hp}).label,'GUARD ACTIVE','V1 does not emit prevention evidence');
 const shadow=b.units.find(u=>u.id==='ally-03');const noHeal=identity.confirmedSkillMoment(shadow,'u03-mend',[],1,false);assert.equal(noHeal,null,'no heal proof for no-op');
 for(const cols of [8,10])for(let row=0;row<7;row++){const size=ui.cellTouchStyle(row,cols,7);assert(parseFloat(size['--cell-touch-w'])<(68+16*row/6)/(cols-1));}
 console.log('PASS P5 director: V1/VNext, priority/layer arbitration, legal targeting, real interruption equivalence, no speculative resolve, single FX owner, neutral GUARD, immutable inputs and disjoint projection.');
}finally{await server.close()}
