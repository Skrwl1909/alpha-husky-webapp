import assert from "node:assert/strict";
import {createServer} from "vite";
const s=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
try {
 const load=path=>s.ssrLoadModule("/tactical-ops-src/"+path+".ts");
 const [{selectAcceptedBattleRules},{beginUnitTurn,createBattle,applyAi},{coordinateSquad},{objectiveTargetScore,aiUsesLegalRules},{applyStatus},{reachableCells,chebyshev}]=await Promise.all(
   ["combat/types","combat/battle","combat/squadCoordination","combat/ai","combat/effects","combat/movement"].map(load));
 selectAcceptedBattleRules({rulesetVersion:"tactical-intent-vnext.0"});
 const unit=(defId,id,c,r)=>({defId,id,c,r});
 const h=(id,c,r)=>unit("hostile",id,c,r);
 const make=(spawns,id)=>{const b=beginUnitTurn(createBattle(null,spawns),id).state;return {...b,units:b.units.map(u=>{const {c,r}=spawns.find(x=>x.id===u.id);return {...u,c,r};})};};
 const guard={type:"skill",skillId:"hound-fortify"};
 const coord=(state,baseline)=>coordinateSquad(state,baseline,objectiveTargetScore);
 const a=make([unit("alpha","alpha",0,2),h("h1",3,1),h("h2",4,2)],"h1");
 const before=JSON.stringify(a),screen=coord(a,guard);
 assert.equal(screen?.reason,"screen");
 assert.deepEqual(screen.action,{type:"move",to:{c:3,r:2},then:guard});
 assert(aiUsesLegalRules(a,screen.action));
 const done=applyAi(a,screen.action);
 const alpha=done.state.units.find(u=>u.id==="alpha");
 const marks=done.state.units.find(u=>u.id==="h2");
 assert(reachableCells(a.units[0],a.units).some(c=>chebyshev(c,marks)<=1));
 assert(!reachableCells(alpha,done.state.units).some(c=>chebyshev(c,marks)<=1));
 assert(done.state.units.find(u=>u.id==="h1").statuses.some(x=>x.type==="GUARD"));
 assert(!marks.statuses.some(x=>x.type==="GUARD"));
 assert.equal(JSON.stringify(a),before);
 assert.equal(coord({...a,units:a.units.filter(u=>u.id!=="h2")},guard),null);

 const jam=make([unit("alpha","alpha",1,2),unit("ally-03","ally-03",6,4),h("h2",4,2),h("h3",2,2)],"h3");
 const peel=coord(jam,{type:"skip"});
 assert.equal(peel?.reason,"jam-approach");
 assert.deepEqual(peel.action,{type:"skill",skillId:"hound-interference",targetId:"alpha"});
 assert(applyAi(jam,peel.action).state.units.find(u=>u.id==="alpha").statuses.some(x=>x.type==="SPD_DOWN"));

 const flank=make([unit("alpha","alpha",2,2),unit("ally-03","ally-03",2,3),h("h2",5,1),h("h4",1,2)],"h4");
 const exposed={...flank,units:flank.units.map(u=>u.id==="ally-03"?applyStatus(u,"DEF_DOWN","hound-aim",2,0.2).unit:u)};
 const strike={type:"skill",skillId:"hostile-maul",targetId:"alpha"};
 const follow=coord(exposed,strike);
 assert.equal(follow?.reason,"follow-exposure");
 assert.equal(follow.action.targetId,"ally-03");
 assert(aiUsesLegalRules(exposed,follow.action));
 assert(applyAi(exposed,follow.action).events.some(x=>x.type==="damage"&&x.unitId==="ally-03"));
 const noWindow={...flank,units:flank.units.filter(u=>u.id!=="h2")};
 assert.equal(coord(noWindow,strike),null);

 const [{enemyActivation},{emptyThreatCycle,hasAlliedReactionWindow,pruneInvalidThreats,markAlliedReaction}]=await Promise.all(
   ["combat/recoverAuthority","combat/intentScheduler"].map(load));
 const common=(state)=>({...state,unitTurn:10,units:state.units.map(u=>({...u,meter:u.team==="ally"?99:0}))});
 const contact=common(make([unit("alpha","alpha",2,2),h("h1",3,2)],"h1"));
 const basic={type:"skill",skillId:"hostile-strike",targetId:"alpha"};
 assert(hasAlliedReactionWindow(contact,"h1"));
 const quick=enemyActivation(contact,emptyThreatCycle(),()=>basic);
 assert.equal(quick.cycle.pending.length,0);
 assert(quick.events.some(e=>e.type==="damage"&&e.unitId==="alpha"));
 assert.equal(quick.state.units.find(u=>u.id==="h1").hasActed,true);
 const warned=enemyActivation(common(jam),emptyThreatCycle(),()=>peel.action);
 assert.equal(warned.cycle.pending.length,1);
 assert.equal(warned.cycle.pending[0].plan.kind,"JAM");
 assert(!warned.events.some(e=>e.type==="damage"||e.type==="status"));
 const reacts=markAlliedReaction(warned.cycle,{...warned.state,activeId:"alpha",unitTurn:11});
 const jamHit=enemyActivation({...warned.state,unitTurn:12,units:warned.state.units.map(u=>({...u,hasActed:false}))},reacts,()=>{throw Error("locked intent may not retarget")});
 assert(jamHit.events.some(e=>e.type==="status"&&e.unitId==="alpha"));

 const lane=common(make([unit("alpha","alpha",2,2),h("h2",3,2)],"h2"));
 const aimed=enemyActivation(lane,emptyThreatCycle(),()=>({type:"move",to:{c:4,r:2},then:{type:"skill",skillId:"hound-aim",targetId:"alpha"}}));
 assert(aimed.events.some(e=>e.type==="move"&&e.unitId==="h2"));
 assert(!aimed.events.some(e=>e.type==="damage"));
 assert.deepEqual(aimed.cycle.pending[0].plan.targetTile,{c:2,r:2});
 assert.equal(aimed.cycle.pending[0].action.type,"skill");
 const escaped={...aimed.state,unitTurn:11,units:aimed.state.units.map(u=>u.id==="alpha"?{...u,r:1}:u)};
 const canceled=pruneInvalidThreats(aimed.cycle,escaped);
 assert.equal(canceled.pending.length,0);
 assert.equal(canceled.ledger.at(-1).reason,"TARGET_MOVED");
 console.log("PASS legal basic contact, Jam retains reaction window, Aim commits real movement before warning, dodge cancels tile lock");
 console.log("PASS real grid body-block + self-only Guard, real Disruptor Jam, real Skirmisher follow-up, no partner fallback, action validity and immutable plan");
}finally{await s.close()}
