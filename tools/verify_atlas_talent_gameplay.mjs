/** Legal commands only, starting from a real synthetic server acceptance.
 * No unit/stat/status/position edits. Output is replayed through Python authority.
 */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createServer} from 'vite';
const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});
try {
 const load=n=>server.ssrLoadModule('/tactical-ops-src/combat/'+n+'.ts');
 const [movement,skills,targeting,battle,recover]=await Promise.all(['movement','skills','targeting','battle','recoverAuthority'].map(load));
 const {canonicalGrowthSkillId:canonical}=await server.ssrLoadModule('/tactical-ops-src/data/playerGrowth.ts');
 const step=(snapshot,command)=>{
  const r=spawnSync(process.execPath,[input.worker],{encoding:'utf8',input:JSON.stringify({encounter:input.encounter,snapshot,command}),maxBuffer:8*1024*1024});
  assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);
 };
 const snap=r=>r.snapshot??Object.fromEntries(['battle','cycle','statusSequence','projectionId'].filter(k=>k in r).map(k=>[k,r[k]]));
 let state=step(),snapshot=snap(state);
 let baselineInput=input.baseline;
 const baselineStep=(snapshot,command)=>{
  const r=spawnSync(process.execPath,[baselineInput.worker],{encoding:'utf8',input:JSON.stringify({encounter:baselineInput.encounter,snapshot,command}),maxBuffer:8*1024*1024});
  assert.equal(r.status,0,r.stderr);return JSON.parse(r.stdout);
 };
 let baselineSnapshot=snap(baselineStep()),activation=null;
 const measured=s=>s.battle.units.map(u=>({id:u.id,hp:u.hp,defeated:u.defeated,cooldowns:u.cooldowns,statuses:u.statuses.map(t=>({type:t.type,duration:t.duration,value:t.value,guardReduction:t.guardReduction}))}));
 assert.deepEqual(measured(snapshot),measured(baselineSnapshot),'paired openings differ beyond growth');
 assert.deepEqual(snapshot,input.snapshot,'worker reproduces accepted opening');
 const commands=[],evidence=[];let multiHit=false;
 const distance=(a,b)=>Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
 for(let n=0;n<320&&snapshot.battle.outcome==='ongoing';n++) {
  const b=snapshot.battle,actor=b.units.find(u=>u.id===b.activeId);
  assert(actor&&!actor.defeated&&actor.team==='ally');
  const enemies=b.units.filter(u=>u.team==='enemy'&&!u.defeated);
  const allies=b.units.filter(u=>u.team==='ally'&&!u.defeated&&u.id!==actor.id);
  const objective=b.objective??{};
  const choices=[];
  if(input.strategy==='defeat') choices.push({type:'skip'});
  else if(!activation&&input.node.discipline==='medic'&&actor.defId!==input.node.heroId)choices.push({type:'skip'});
  else {
   if(battle.canRecover(b)&&activation)choices.push({type:'recover'});
   if(objective.type==='INTERCEPT'&&!actor.hasMoved){
    const courier=enemies.find(u=>u.id===objective.targetId);
    if(courier){
     const cell=movement.reachableCells(actor,b.units).sort((a,c)=>distance(a,courier)-distance(c,courier))[0];
     if(cell&&distance(cell,courier)<distance(actor,courier))choices.push({type:'move',c:cell.c,r:cell.r});
    }
   }
   if(input.kind==='pack-link'&&actor.id==='alpha'&&!actor.packLinkUsed&&!actor.hasMoved&&allies.length&&!allies.some(u=>movement.chebyshev(u,actor)<=1)){
    const nearest=c=>Math.min(...allies.map(u=>movement.chebyshev(u,c)));
    const cell=movement.reachableCells(actor,b.units).sort((a,c)=>nearest(a)-nearest(c))[0];
    if(cell&&nearest(cell)<nearest(actor))choices.push({type:'move',c:cell.c,r:cell.r});
   }
   if(input.node.effect.condition==='moved'&&actor.defId===input.node.heroId&&!actor.hasMoved){
    const cell=movement.reachableCells(actor,b.units).find(c=>enemies.some(e=>Math.max(Math.abs(c.c-e.c),Math.abs(c.r-e.r))<=skills.unitSkills(actor).find(s=>canonical(s.id)===input.node.skillId).maxRange));
    if(cell)choices.push({type:'move',c:cell.c,r:cell.r});
   }
   if(actor.defId===input.node.heroId&&!actor.hasMoved){
    const setupBleed=(input.node.effect.requiresStatus||input.node.effect.append?.requiresStatus)&&actor.id==='alpha'&&!enemies.some(e=>e.statuses.some(t=>t.type==='BLEED'));
    const desired=skills.unitSkills(actor).find(s=>canonical(s.id)===(setupBleed?'alpha-rend':input.node.skillId));
    if(desired&&desired.targetType==='ENEMY_SINGLE'&&!targeting.validTargetIds(b.units,actor,desired).length){
     const nearest=c=>Math.min(...enemies.map(e=>movement.chebyshev(c,e)));
     const cell=movement.reachableCells(actor,b.units).sort((a,c)=>nearest(a)-nearest(c))[0];
     if(cell&&nearest(cell)<nearest(actor))choices.push({type:'move',c:cell.c,r:cell.r});
    }
   }
   const available=skills.unitSkills(actor).filter(s=>!actor.cooldowns[s.id]&&(activation||input.node.skillId!=='u03-mend'||canonical(s.id)==='u03-mend'));
   const ranked=available.sort((a,c)=>{
    const score=s=>(input.node.effect.requiresStatus||input.node.effect.append?.requiresStatus)&&actor.id==='alpha'&&canonical(s.id)==='alpha-rend'?250:canonical(s.id)===input.node.skillId&&actor.defId===input.node.heroId?200:input.kind==='pack-link'&&canonical(s.id)==='alpha-howl'?100:
      input.kind==='wide-lunge'&&canonical(s.id)==='u02-burst'?100:
      input.kind==='blood-scent'&&canonical(s.id)==='alpha-strike'&&enemies.some(e=>e.statuses.some(t=>t.type==='BLEED'&&t.duration>0))?110:
      canonical(s.id)==='alpha-rend'?90:s.targetType==='ENEMY_SINGLE'?50:0;
    return score(c)-score(a);
   });
   for(const s of ranked){
    const ids=targeting.validTargetIds(b.units,actor,s);
    if(targeting.skillNeedsTargetPick(s)) {
     const candidates=s.targetType==='ALLY_SINGLE'?b.units.filter(u=>u.team==='ally'&&!u.defeated&&u.hp<u.maxHp*0.6):enemies;
     const targets=candidates.filter(e=>ids.includes(e.id)&&!(input.kind==='blood-scent'&&actor.id!=='alpha'&&e.statuses.some(t=>t.type==='BLEED'&&t.duration>0))).sort((a,c)=>{
      if(objective.type==='INTERCEPT'&&(a.id===objective.targetId||c.id===objective.targetId))return a.id===objective.targetId?-1:1;
      if(input.kind==='blood-scent'&&s.id==='alpha-strike'){
       const bleed=u=>u.statuses.some(t=>t.type==='BLEED'&&t.duration>0)?1:0;
       if(bleed(a)!==bleed(c))return bleed(c)-bleed(a);
      }
      // Let REND's target survive long enough for a legal bleeding follow-up.
      if(input.node.effect.requiresStatus||input.node.effect.append?.requiresStatus){const mark=u=>u.statuses.some(t=>t.type==='BLEED')?1:0;return mark(c)-mark(a)||c.hp-a.hp;}
      return input.kind==='blood-scent'?c.hp-a.hp:a.hp-c.hp;
     });
     for(const t of targets)choices.push({type:'skill',skillId:s.id,targetId:t.id});
    }else if(['SELF','ALLY_AOE','ENEMY_AOE'].includes(s.targetType)){
     if(s.id==='alpha-howl'&&input.kind==='pack-link'&&!allies.some(u=>movement.chebyshev(u,actor)<=1))continue;
     choices.push({type:'skill',skillId:s.id});
    }
   }
   const objectiveRoute=['RECOVER','INTERCEPT','HOLD'].includes(objective.type)&&objective.terminal;
   const target=objectiveRoute?objective.terminal:enemies.sort((a,c)=>distance(actor,a)-distance(actor,c))[0];
   if(!actor.hasMoved&&target&&(activation||input.node.discipline!=='medic')){
    const cells=movement.reachableCells(actor,b.units).sort((a,c)=>distance(a,target)-distance(c,target));
    const move=cells.find(c=>distance(c,target)<distance(actor,target));
    if(move)choices.push({type:'move',c:move.c,r:move.r});
   }
   choices.push({type:'skip'});
  }
  let accepted=null,chosen=null;
  for(const command of choices){
   // Precheck shared legal combat actions; RECOVER has family-specific rules.
   if(command.type!=='recover'&&!recover.legalAlliedAction(b,command))continue;
   const next=step(snapshot,command);
   if(next){accepted=next;chosen=command;break;}
  }
  assert(accepted,'no accepted legal action');
  const frames=accepted.frames??accepted.view?.frames??[];
  for(const f of frames){
   for(const e of f.events??[])if((e.text??'').includes('PACK LINK')||(e.text??'').includes('BLOOD SCENT')) evidence.push(e);
   if(chosen.skillId&&canonical(chosen.skillId)==='u02-burst'&&(f.events??[]).filter(e=>e.type==='damage'&&e.amount>0).length>=2)multiHit=true;
  }
  if(!activation){
   const baselineNext=baselineStep(baselineSnapshot,chosen);
   if(!baselineNext)activation={commandIndex:commands.length,kind:'newly-legal-command',command:chosen};
   else {const next=snap(baselineNext);
    const beforeFrames=baselineNext.frames??baselineNext.view?.frames??[],afterFrames=accepted.frames??accepted.view?.frames??[];
    for(let i=0;i<Math.min(beforeFrames.length,afterFrames.length)&&!activation;i++){
     if(JSON.stringify(measured(beforeFrames[i]))!==JSON.stringify(measured(afterFrames[i])))activation={commandIndex:commands.length,frameIndex:i,kind:'measured-action-frame',command:chosen,before:measured(beforeFrames[i]),after:measured(afterFrames[i])};
    }
    if(!activation&&JSON.stringify(measured(next))!==JSON.stringify(measured(snap(accepted))))activation={commandIndex:commands.length,kind:'measured-state-change',command:chosen,before:measured(next),after:measured(snap(accepted))};baselineSnapshot=next;}
  }
  commands.push(chosen);state=accepted;snapshot=snap(state);
  // Endless Last Howl: finish using legal skips after wave three.
  if(input.family==='last-howl'&&(state.view?.wave??1)>=4)input.strategy='defeat';
 }
 assert.notEqual(snapshot.battle.outcome,'ongoing','legal play did not reach terminal');
 if(!activation)writeFileSync('artifacts/atlas-v3/talent-failed.json',JSON.stringify({node:input.node,commands,snapshot,actorSkills:snapshot.battle.units.filter(u=>u.team==='ally').map(u=>({id:u.id,skills:skills.unitSkills(u)}))},null,2));
 assert(activation,'talent never activated in legal play: '+input.node.id);
 writeFileSync(process.argv[3],JSON.stringify({activation,nodeId:input.node.id,commands,evidence,multiHit,snapshot,report:state.report??state.view?.result??null,outcome:snapshot.battle.outcome}));
 console.log('PASS legal worker gameplay',input.label,commands.length,snapshot.battle.outcome,'events',evidence.length,'multiHit',multiHit);
}finally{await server.close();}
