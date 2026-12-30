import assert from "node:assert/strict";
import {createServer} from "vite";
import {writeFileSync} from "node:fs";
import {performance} from "node:perf_hooks";

const server=await createServer({configFile:false,server:{middlewareMode:true},appType:"custom"});
try{
 const rt=await server.ssrLoadModule("/tactical-ops-src/combat/realtimeDefense.ts");
 const v1=await server.ssrLoadModule("/tactical-ops-src/combat/squadDefense.ts");
 const types=await server.ssrLoadModule("/tactical-ops-src/combat/types.ts");
 const effects=await server.ssrLoadModule("/tactical-ops-src/combat/effects.ts");
 const ids=v1.DEFENDERS,large=rt.RT_MAP_LARGE,small=rt.RT_MAP_SMALL,kit=rt.rtDefenseKit();
 const place=points=>Object.fromEntries(ids.map((id,i)=>[id,{c:points[i][0],r:points[i][1]}]));
 const cells=placement=>ids.map(id=>placement[id]);
 const checkPlacement=(map,placement)=>ids.every(id=>rt.rtLegalPlacement(map,placement,id,placement[id]));
 const enemyProfile=u=>({defId:u.defId,name:u.name,archetype:u.archetype,maxHp:u.maxHp,atk:u.atk,def:u.def,spd:u.spd,move:u.move,skillIds:u.skillIds});
 const firstProfiles=(battle,seen)=>{for(const u of battle.units.filter(u=>u.team==="enemy"))if(!seen.has(u.id))seen.set(u.id,enemyProfile(u));};
 const summarize=(q,id,label,placement,extra={})=>({label,mapId:id,cells:cells(placement),status:q.status,integrity:q.integrity,stopped:q.stopped,breaches:q.breaches,elapsedMs:q.elapsedMs,revision:q.revision,squadHP:q.battle.units.filter(u=>u.team==="ally").map(u=>u.hp),contributions:q.contributions,waves:q.waveResults,...extra});
 const run=(map,placement,label,withAssertions=true)=>{
  const t=performance.now();
  const sim=new rt.RealtimeDefense(map,placement);let q=sim.view(),previous=q,parallel=0,parallelAllies=0,moveTogether=0,firstActors=new Set(),casts=0,actionsSeen=new Map();
  let cooldownSeen=false,independentExpiry=false,slowMovementSeen=false,bleedTickSeen=false;
  const seen=new Map();firstProfiles(q.battle,seen);
  while(q.status==="ACTIVE"){
   previous=q;q=sim.step();const frames=q.frames??[];
   const acted=frames.filter(f=>f.skillId);
   for(const frame of frames)firstProfiles(frame.battle,seen);
   firstProfiles(q.battle,seen);
   if(frames.some(f=>f.events.some(e=>e.type==="ticker"&&e.text?.endsWith("  ·  BLEED"))))bleedTickSeen=true;
   assert.equal(q.battle.activeId,null,"no initiative actor");
   assert(q.battle.units.every(u=>u.meter===0),"no initiative meter");
   casts+=acted.length;if(acted.length>1)parallel++;
   if(acted.filter(f=>f.before.units.some(u=>u.id===f.actorId&&u.team==="ally")).length>1)parallelAllies++;
   if(frames.some(f=>f.events.filter(e=>e.type==="move").length>1))moveTogether++;
   for(const f of acted){
    firstActors.add(f.actorId);const key=f.actorId+":"+f.skillId;
    if(withAssertions&&actionsSeen.has(key)){
      // No queued turns can advance the clock; every frame shares fixed tick.
      assert(q.elapsedMs>actionsSeen.get(key));
      const before=f.before.units.find(u=>u.id===f.actorId);
      assert((before.cooldowns[f.skillId]??0)<=0);
    }
    actionsSeen.set(key,q.elapsedMs);
   }
   for(const u of q.battle.units){
    if(u.team==="ally")assert.deepEqual({c:u.c,r:u.r},placement[u.id]);
    const old=previous.battle.units.find(p=>p.id===u.id);
    if(u.team==="enemy"&&old?.statuses.some(z=>z.type==="SPD_DOWN"&&z.duration>0.1)&&q.positions[u.id]&&previous.positions[u.id]){
      const a=q.positions[u.id],b=previous.positions[u.id],delta=Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
      if(delta>0&&delta<0.1)slowMovementSeen=true;
    }
    if(Object.values(u.cooldowns).some(v=>v>0))cooldownSeen=true;
    if(old&&Object.keys(u.cooldowns).some(k=>u.cooldowns[k]<(old.cooldowns[k]??0))&&!acted.some(f=>f.actorId===u.id))independentExpiry=true;
    assert(u.hp>=0&&u.hp<=u.maxHp);
    assert(Object.values(u.cooldowns).every(v=>v>=0));
   }
   assert(q.elapsedMs===q.revision*rt.RT_TICK_MS);
   assert(q.revision<=1800);
   assert(q.integrity===map.integrity-q.breaches);
   assert(q.remaining===q.total-q.stopped-q.breaches);
  }
  assert(q.battle.results.bonesRecovered===0);
  const done=sim.view();assert.deepEqual(sim.step(),done,"terminal must not advance");
  return {summary:summarize(done,map.id,label,placement,{parallel,parallelAllies,moveTogether,casts,cooldownSeen,independentExpiry,cpuMs:performance.now()-t,slowMovementSeen,bleedTickSeen,enemyProfiles:Object.fromEntries(seen)}),done};
 };
 // Map & shared canonical data gates, no global grid changes in simulation.
 assert.equal(small.cols,10);assert.equal(small.rows,7);
 assert(large.cols>small.cols&&large.rows>small.rows);
 assert.deepEqual(small.paths,v1.DEFENSE_MAP.paths);
 assert.deepEqual(small.arrivals.map(a=>[a.lane,a.kind,a.wave]),v1.DEFENSE_MAP.arrivals.map(a=>[a.lane,a.kind,a.wave]));
 assert.deepEqual(small.arrivals,large.arrivals);
 assert.deepEqual(small.placementCells,v1.DEFENSE_CELLS);
 const common=large.paths.north.filter(c=>large.paths.center.some(d=>c.c===d.c&&c.r===d.r));
 assert(common.length>=1&&common.length<large.paths.north.length);
 const clone=()=>structuredClone(large);
 assert.throws(()=>rt.validateRTMap({...clone(),cols:1}));
 assert.throws(()=>rt.validateRTMap({...clone(),arrivals:[...large.arrivals,large.arrivals[0]]}));
 assert.throws(()=>rt.validateRTMap({...clone(),arrivals:[]}));
 assert.throws(()=>rt.validateRTMap({...clone(),arrivals:[{...large.arrivals[0],id:"alpha"}]}));
 assert.throws(()=>rt.validateRTMap({...clone(),placementCells:[...large.placementCells,large.paths.north[0]]}));
 const broken=clone();broken.paths.north[1]={c:0,r:0};assert.throws(()=>rt.validateRTMap(broken));
 assert.throws(()=>rt.validateRTMap({...clone(),arrivals:[{...large.arrivals[0],atMs:17}]}));
 const vals=u=>({id:u.id,defId:u.defId,hp:u.hp,maxHp:u.maxHp,atk:u.atk,spd:u.spd,def:u.def,move:u.move,skillIds:u.skillIds,growth:u.growth});
 assert.deepEqual(kit.map(vals),v1.defenseKit().map(vals),"identical training kit, no invented player stats");
 types.selectAcceptedBattleRules(null);
 const cols=types.GRID_COLS,rows=types.GRID_ROWS;
 const statusSeq=effects.getStatusSequence();
 const fallback=place([[3,4],[3,6],[5,6]]);
 const east=place([[11,6],[11,3],[10,8]]);
 const central=place([[8,4],[8,6],[8,7]]);
 const poor=place([[10,7],[5,9],[3,8]]);
 for(const p of [fallback,east,central,poor])assert(checkPlacement(large,p));
 assert.throws(()=>new rt.RealtimeDefense(large,rt.rtBlankPlacement()));
 const duplicate=place([[3,4],[3,4],[5,6]]);assert.throws(()=>new rt.RealtimeDefense(large,duplicate));
 const A=run(large,central,"A-central"),B=run(large,east,"B-east-spread"),C=run(large,fallback,"C-fallback-synergy"),D=run(large,poor,"D-poor");
 assert.deepEqual([A.done.integrity,A.done.stopped],[1,4]);
 assert.deepEqual([B.done.integrity,B.done.stopped,B.done.elapsedMs],[3,6,12100]);
 assert.deepEqual([C.done.integrity,C.done.stopped,C.done.elapsedMs],[3,6,19700]);
 assert.deepEqual([D.done.integrity,D.done.stopped,D.done.breaches,D.done.elapsedMs],[0,2,3,18200]);
 assert(B.summary.parallelAllies>0&&C.summary.moveTogether>0&&B.summary.independentExpiry&&C.summary.cooldownSeen);
 assert(B.summary.slowMovementSeen&&B.summary.bleedTickSeen,"canonical slow affects real-time movement and BLEED ticks independently");
 assert.notDeepEqual(B.done.contributions,C.done.contributions);
 assert.equal(types.GRID_COLS,cols);assert.equal(types.GRID_ROWS,rows);assert.equal(effects.getStatusSequence(),statusSeq);
 // Replay identical and concurrently interleaved sessions remain deterministic.
 const a=new rt.RealtimeDefense(large,east),b=new rt.RealtimeDefense(large,east);
 let qa=a.view(),qb=b.view();const paused=qa;
 for(let i=0;i<10;i++){qb=b.step();assert.deepEqual(a.view(),paused);}
 while(qa.status==="ACTIVE"||qb.status==="ACTIVE"){if(qa.status==="ACTIVE")qa=a.step();if(qb.status==="ACTIVE")qb=b.step();}
 assert.deepEqual(a.view(),b.view());assert.deepEqual(a.view(),B.done);
 // Whole squad coverage of distinct cells, no hidden enemy lane deployment.
 const cover=rt.rtSquadLaneCoverage(large,kit,east);
 assert(cover.covered>0&&cover.covered<=cover.total);
 for(const u of kit){
  const q=east[u.id];
  for(const sk of rt.rtDefenseCoverage(large,u,q)){assert(sk.cells.every(c=>c.c>=0&&c.c<large.cols&&c.r>=0&&c.r<large.rows));}
  assert(!rt.rtLegalPlacement(large,east,u.id,large.paths.north[0]));
 }
 // Different pressure tests use the exact same units and HP/skills, only entry
 // lane/schedule changes; no additional runtime mode or published variant.
 const scenarios={
 standard:large,
 north:{...large,id:large.id+"-north",arrivals:large.arrivals.map((a,i)=>({...a,lane:i%3===0?"center":"north",atMs:Math.floor(i/2)*3500+i%2*300}))},
 south:{...large,id:large.id+"-south",arrivals:large.arrivals.map((a,i)=>({...a,lane:i%3===0?"center":"south",atMs:Math.floor(i/2)*3500+i%2*300}))},
 compressed:{...large,id:large.id+"-compressed",arrivals:large.arrivals.map((a,i)=>({...a,atMs:Math.floor(i/2)*1900+i%2*300}))}
 };
 const stressLayouts={central:place([[8,5],[9,6],[8,6]]),fallback,east,deepSpread:place([[11,6],[6,3],[11,8]])};
 const stress=[];
 for(const [label,p] of Object.entries(stressLayouts))for(const [scenario,map] of Object.entries(scenarios))stress.push(run(map,p,label+"/"+scenario).summary);
 const row=(label,scenario)=>stress.find(x=>x.label===label+"/"+scenario);
 assert(row("central","north").integrity===0&&row("central","south").integrity===3);
 assert(row("deepSpread","standard").elapsedMs<row("fallback","standard").elapsedMs);
 assert(row("deepSpread","south").integrity<row("fallback","south").integrity);
 // Baseline comparison at identical geometry/formation and V1-derived enemy set.
 const smallLayouts={
 "small-central":place([[4,2],[5,4],[4,4]]),
 "small-distributed":place([[2,2],[8,2],[8,4]]),
 "small-alternate":place([[5,0],[5,4],[5,6]])
 };
 const comparisons=[];
 for(const [label,p] of Object.entries(smallLayouts)){
  const old=new v1.SquadDefense(p);let q=old.view();const oldProfiles=new Map();firstProfiles(q.battle,oldProfiles);
  while(q.status==="ACTIVE"){q=old.step();for(const frame of q.frames??[])firstProfiles(frame.battle,oldProfiles);firstProfiles(q.battle,oldProfiles);}
  const newer=run(small,p,label).summary;
  const matched=[];
  for(let i=0;i<small.arrivals.length;i++){
    const oldId=v1.DEFENSE_MAP.arrivals[i].id,newId=small.arrivals[i].id;
    if(oldProfiles.has(oldId)&&newer.enemyProfiles[newId]){
      const oldProfile=oldProfiles.get(oldId),rtProfile=newer.enemyProfiles[newId];
      assert.deepEqual(oldProfile,rtProfile,"exact canonical enemy profile "+oldId);
      matched.push({oldId,newId,profile:oldProfile});
    }
  }
  comparisons.push({label,cells:cells(p),v1:{status:q.status,integrity:q.integrity,stopped:q.stopped,breaches:q.breaches,activations:q.revision,contributions:q.contributions},realtimeSmall:newer,matchedEnemyProfiles:matched});
 }
 assert(comparisons.some(x=>x.matchedEnemyProfiles.length===6),"all six enemy archetype stats matched on an actual V1/RT trial");
 const evidence={scope:"Deterministic actual shared skill/damage rules, canonical training kit. V1 activation count not equivalent to wall time. Sim CPU here is not renderer/device performance; physical fun unverified.",timingDifferences:"V1 uses initiative SPD and personal turns, integer moves of move stat, arrivals at rounds 1/3/5. RT uses fixed 100ms step, continuous per-archetype speed (runner 1.45, skirmisher 1.15, disruptor 0.9 cells/sec), 1 authored turn = 1 sim second for cooldowns/statuses, action interval scales independently with effective SPD; arrivals at seconds 0/0.4/3.5/3.9/7/7.4. Canonical damage/skill stat/loadouts unchanged; tied actions resolved in stable documented order.",tickMs:rt.RT_TICK_MS,largeGrid:[large.cols,large.rows],sharedJunctionCells:common,layouts:[A.summary,B.summary,C.summary,D.summary],stress,comparisons};
 if(process.env.RT_EVIDENCE)writeFileSync(process.env.RT_EVIDENCE,JSON.stringify(evidence,null,2));
 console.log(JSON.stringify({layouts:evidence.layouts,stress:stress.map(x=>({label:x.label,integrity:x.integrity,stopped:x.stopped,elapsedMs:x.elapsedMs,squadHP:x.squadHP})),comparisons:comparisons.map(x=>({label:x.label,v1:[x.v1.integrity,x.v1.stopped,x.v1.activations],realtimeSmall:[x.realtimeSmall.integrity,x.realtimeSmall.stopped,x.realtimeSmall.elapsedMs]}))},null,2));
 console.log("PASS: map/path/deployment validation; canonical kit & identical small geometry/waves/archetypes; 100ms deterministic parallel independent simulation; fixed defenders; pause by withholding steps; real cooldown and status effects; no grid/status-global mutation; two viable strategies, central pressure counterexample and no payout; V1 comparison.");
}finally{await server.close();}
