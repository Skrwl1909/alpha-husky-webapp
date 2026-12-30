import {createServer} from 'vite';import {writeFileSync} from 'node:fs';import assert from 'node:assert/strict';
const server=await createServer({configFile:false,server:{middlewareMode:true},appType:'custom'});
try{
 const m=await server.ssrLoadModule('/tactical-ops-src/combat/squadDefense.ts');
 const ids=m.DEFENDERS;
 const samples=[];
 const blank=m.blankPlacement();
 const initial=m.DEFENSE_CELLS[0];
 assert(m.legalPlacement(blank,ids[0],initial));
 const occupied={...blank,[ids[0]]:initial};
 assert(!m.legalPlacement(occupied,ids[1],initial));
 assert(!m.legalPlacement(blank,ids[0],m.DEFENSE_MAP.relay));
 assert.throws(()=>new m.SquadDefense(blank));

 const test=(cells,label)=>{
  const p=Object.fromEntries(ids.map((id,i)=>[id,cells[i]]));const run=new m.SquadDefense(p),frames=[];
  let q=run.view();while(q.status==='ACTIVE'){q=run.step();frames.push(...q.frames);for(const u of q.battle.units.filter(x=>x.team==='ally'))assert.deepEqual({c:u.c,r:u.r},p[u.id]);}
  assert.equal(q.battle.results?.bonesRecovered,0);
  assert(q.stopped+q.breaches<=q.total);
  assert.equal(q.integrity,m.DEFENSE_MAP.integrity-q.breaches);
  if(q.status==="VICTORY")assert.equal(q.stopped+q.breaches,q.total);
  const result={label,cells,status:q.status,integrity:q.integrity,stopped:q.stopped,breaches:q.breaches,turns:q.revision,hp:q.battle.units.filter(u=>u.team==='ally').map(u=>u.hp),contributions:q.contributions};samples.push(result);return result;
 };
 const C=(c,r)=>({c,r});
 for(const [i,cs] of [[[2,2],[8,2],[8,4]],[[2,2],[4,2],[6,4]],[[3,2],[4,4],[2,4]],[[4,2],[5,4],[3,4]],[[4,4],[5,2],[3,2]],[[5,0],[5,4],[5,6]],[[2,2],[2,4],[3,4]],[[7,2],[7,4],[6,2]],[[4,2],[5,4],[4,4]]].entries())console.log(test(cs.map(x=>C(...x)),'hand-'+i));
 let seed=15;const r=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
 for(let i=0;i<120;i++){
  const cs=[];while(cs.length<3){const p=m.DEFENSE_CELLS[Math.floor(r()*m.DEFENSE_CELLS.length)];if(!cs.includes(p))cs.push(p);}
  test(cs,'random-'+i);
 }
 console.log('summary',samples.reduce((a,x)=>(a[x.status]++,a),{VICTORY:0,DEFEAT:0}));
 console.log('perfect',samples.filter(x=>x.integrity===2).length,'top',samples.sort((a,b)=>b.integrity-a.integrity||b.stopped-a.stopped).slice(0,5));
 const a=samples.find(x=>x.label==="hand-0"),b=samples.find(x=>x.label==="hand-2"),c=samples.find(x=>x.label==="random-13");
 assert.equal(a.status,"DEFEAT");assert.equal(b.status,"VICTORY");assert.equal(c.status,"VICTORY");
 assert(b.integrity>a.integrity&&c.integrity>a.integrity);
 assert.notDeepEqual(b.cells,c.cells);
 const before=JSON.stringify(b);const again=test(b.cells,"hand-2");assert.equal(JSON.stringify(again),before);
 if(process.env.SQUAD_DEFENSE_MATRIX_OUT)writeFileSync(process.env.SQUAD_DEFENSE_MATRIX_OUT,JSON.stringify(samples.slice(0,129),null,2));
 console.log("PASS: seeded 129 formations, fixed defenders, legal placement, deterministic two viable routes, breach loss, zero payout.");
}finally{await server.close()}
