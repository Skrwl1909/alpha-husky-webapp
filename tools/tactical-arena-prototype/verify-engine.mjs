/** Runs the same authority and tactics as the QA client; never touches an account. */
import assert from "node:assert/strict";
import {createServer} from "vite";
import {writeFileSync} from "node:fs";
const srv=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
const rows=[];
try{
 const api=await srv.ssrLoadModule("/tools/tactical-arena-prototype/engine.ts");
 const {createArena,resumeArena,previewArena,viewArena,chooseTurn,stepArena}=api;
 const base={playerBuild:"reach",enemyBuild:"control",playerRole:"feral",enemyRole:"trickster",objective:"elimination",side:"west"};
 const test=createArena(base);
 assert.throws(()=>createArena({...base,accountId:"test"}),/invalid_arena_setup/);
 assert.equal(stepArena(test,{type:"recover",turn:test.battle.unitTurn}),null);
 assert.equal(stepArena(test,{type:"move",turn:test.battle.unitTurn,c:99,r:99}),null);
 assert.equal(stepArena(test,{type:"skill",turn:test.battle.unitTurn,skillId:"pet-brace"}),null);
 assert.equal(stepArena(test,{type:"skip",turn:test.battle.unitTurn+1}),null);
 assert.equal(stepArena(test,{type:"skip",turn:test.battle.unitTurn,rewards:10000}),null);
 const preview=previewArena(base);
 assert.equal(preview.ally.length,3);
 assert.equal(preview.enemy.length,3);
 assert.equal(preview.ally.find(u=>u.role==="companion").skills[1].id,"pet-brace");
 assert.equal(preview.enemy.find(u=>u.role==="companion").skills[1].id,"pet-hamstring");
 assert.equal(preview.ally[0].atk,preview.enemy[0].atk);
 const style={reach:"pressure",guard:"hold",control:"tempo"};
 function go(setup,{message="matrix",policy,throwOpening=false}={}){
  let m=createArena(setup);
  const first=m.firstActor;
  for(let i=0;i<120&&!m.result;i++){
   const commands=chooseTurn(m,policy,throwOpening&&i<2);
   for(const c of commands){
    const {legal}=viewArena(m);
    assert(legal.some(({name,...x})=>x.type===c.type&&x.turn===c.turn&&(x.type==="move"?x.c===c.c&&x.r===c.r:x.type==="skill"?x.skillId===c.skillId&&x.targetId===c.targetId:true)),JSON.stringify(c));
    const before=m;
    m=stepArena(m,c);
    assert(m,JSON.stringify(c));
    if(c.type==="move")assert.equal(stepArena(m,c),null,"a second move in the same turn is forbidden");
    if(c.type!=="move")assert.equal(stepArena(m,c),null,"a stale turn is rejected");
    assert.notEqual(before,m,"functional transition");
   }
  }
  assert(m.result,"must reach bounded terminal");
  const snap=JSON.parse(JSON.stringify({setup:m.setup,commands:m.commands}));
  if(rows.length<8||message!=="matrix")assert.deepEqual(resumeArena(snap),m);
  assert.equal(stepArena(m,{type:"skip",turn:m.battle.unitTurn}),null,"no command after outcome");
  const score=m.score;
  const firstTeam=first?.startsWith(setup.side==="west"?"0:":"1:")?"player":"enemy";
  const dmg={ally:0,enemy:0};const hp={ally:0,enemy:0};
  for(const u of m.battle.units)hp[u.team]+=u.hp;
  for(const l of m.log)for(const e of l.events)if(e.type==="damage"){const t=m.battle.units.find(u=>u.id===e.unitId); if(t)dmg[t.team]+=e.amount??0;}
  const activated={ally:0,enemy:0};
  for(const l of m.log)if(l.team&&l.command==="skill"&&l.events.some(e=>["damage","heal","status"].includes(e.type)))activated[l.team]++;
  rows.push({...setup,message,policy:policy??style[setup.playerBuild],throwOpening,firstTeam,...m.result,score,dmg,hp,activated,commands:m.commands.length});
  return m;
 }
 for(const objective of ["elimination","relay"]){
  const matchups=[["reach","reach"],["control","control"],["guard","guard"],["reach","control"],["reach","guard"],["control","guard"]];
  for(const [playerBuild,enemyBuild] of matchups)
   for(const side of ["west","east"])go({...base,objective,playerBuild,enemyBuild,playerRole:"trickster",enemyRole:"trickster",side});
  for(const playerRole of ["feral","trickster","mystic"])
   for(const side of ["west","east"])go({...base,objective,playerBuild:"control",enemyBuild:"control",playerRole,enemyRole:"trickster",side},{message:"companion only"});
  for(const policy of ["pressure","hold","tempo"])
   go({...base,objective},{message:"same build, alternate strategy",policy});
  go({...base,objective},{message:"same setup, two skipped opportunities",throwOpening:true});
 }
 assert(rows.some(x=>x.outcome==="victory"));
 assert(rows.some(x=>x.outcome==="defeat"));
 assert(rows.some(x=>x.reason==="relay"));
 assert(rows.some(x=>x.reason==="elimination"));
 assert(rows.every(x=>x.round<=12));
 assert(rows.every(x=>x.firstTeam===(x.side==="west"?"player":"enemy")));
 assert(rows.filter(x=>x.playerBuild===x.enemyBuild&&x.playerRole===x.enemyRole&&x.policy===style[x.playerBuild]).some((x,i,rs)=>rs.some(y=>x.side!==y.side&&x.objective===y.objective&&x.playerBuild===y.playerBuild&&x.outcome!==y.outcome)),"a mirror must surface a side advantage rather than hiding it");
 if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(rows,null,2));
 console.log(JSON.stringify({duels:rows.length,commands:rows.reduce((a,r)=>a+r.commands,0),outcomes:Object.fromEntries(["victory","defeat","draw"].map(x=>[x,rows.filter(r=>r.outcome===x).length])),reasons:Object.fromEntries(["elimination","relay","time"].map(x=>[x,rows.filter(r=>r.reason===x).length]))}));
 console.log("PASS authoritative actions, frozen previews, deterministic replay/resume, mirrors, companion skills, win/loss and no account writes");
}finally{await srv.close();}
