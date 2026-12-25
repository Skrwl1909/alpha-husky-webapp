import {readFileSync,writeFileSync} from 'node:fs';import {spawnSync} from 'node:child_process';import {resolve} from 'node:path';import{createServer}from'vite';import assert from'node:assert/strict';
const style=process.env.STYLE||'balanced';const run=JSON.parse(readFileSync(process.argv[2],'utf8')),path=resolve(process.argv[3]),out=process.argv[4];
const srv=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom'});
try{
 const {stepRecover}=await srv.ssrLoadModule('/tactical-ops-src/combat/recoverAuthority.ts');
 const {trySkill,tryMove,tryRecover,reachableCells,availableSkills,skillNeedsTargetPick}=await srv.ssrLoadModule('/tactical-ops-src/combat/index.ts');
 stepRecover(run,undefined,undefined,run.powerProjection,run.corePetArchetype?{petRole:run.corePetArchetype}:undefined);
 const step=(snapshot,command)=>{const p=spawnSync(process.execPath,[path],{input:JSON.stringify({encounter:run,snapshot,command}),encoding:'utf8',maxBuffer:8*1024*1024});assert.equal(p.status,0,p.stderr);let x=JSON.parse(p.stdout);assert(x);return x};
 const dist=(a,b)=>Math.abs(a.c-b.c)+Math.abs(a.r-b.r);let x=step(),actions=[],buffs=[];const initial=x.battle;
 for(let i=0;i<120&&x.battle.outcome==='ongoing';i++){
  const b=x.battle,actor=b.units.find(u=>u.id===b.activeId),obj=b.objective;assert(actor?.team==='ally');
  const others=b.units.filter(u=>u.team==='ally'&&!u.defeated&&u.id!==actor.id);
  const enemies=b.units.filter(u=>u.team==='enemy'&&!u.defeated);
  const pending=x.cycle.pending.map(t=>t.plan);
  const courier=obj.type==="INTERCEPT"?enemies.find(u=>u.id===obj.targetId):null;
  const hold=obj.terminal,radius=obj.holderRadius??obj.radius??1,holdByOther=hold&&others.some(u=>dist(u,hold)<=radius);
  let best={score:-Infinity};
  for(const cell of [null,...reachableCells(actor,b.units)]){
   const moved=cell?tryMove(b,cell.c,cell.r):null;if(cell&&!moved?.ok)continue;const state=moved?.state||b,me=state.units.find(u=>u.id===actor.id);
   const pos=hold ? (holdByOther?(dist(me,hold)<=radius+1?12:0)-dist(me,hold)*5:(dist(me,hold)<=radius?100:0)-dist(me,hold)*12) : -Math.min(...enemies.map(u=>dist(u,me)),6)*3;
   const choices=[{type:'skip'},...(tryRecover(state).ok?[{type:'recover'}]:[]),...availableSkills(state,me).filter(s=>s.ready).flatMap(s=>skillNeedsTargetPick(s)?s.targets.map(targetId=>({type:'skill',skillId:s.id,targetId})):[{type:'skill',skillId:s.id}])];
   for(const act of choices){
    const applied=act.type==='skill'?trySkill(state,act.skillId,act.targetId):null;if(applied&&!applied.ok)continue;
    let score=pos+(cell?-.4:0)+(act.type==='recover'?10000:0)+(courier?-dist(me,courier)*15+(dist(me,obj.exit)<=1?40:0):0);
    if(obj.type==='RECOVER')score+= (dist(actor,obj.terminal)-dist(me,obj.terminal))*20;
    if(style==='bypass'&&obj.type==='RECOVER'){
      if(actor.id==='alpha')score+=(dist(actor,obj.terminal)-dist(me,obj.terminal))*100+(me.r>obj.terminal.r?20:0);
      if(actor.id==='ally-02'&&act.targetId==='h2')score+=80;
      if(actor.id==='ally-02'&&act.skillId==='u02-suppress'&&act.targetId==='h1')score+=70;
      if(actor.id==='ally-03'&&act.skillId==='u03-pack')score+=50;
    }
    if(style==='rush'&&obj.type==='RECOVER')score+= (dist(actor,obj.terminal)-dist(me,obj.terminal))*100;
    if(style==='screen'&&obj.type==='RECOVER'){
      if(act.skillId==='u02-suppress'||act.skillId==='u03-pack'||act.skillId==='u03-mend')score+=30;
      if(actor.id!=='alpha')score+=dist(me,obj.terminal)*3;
    }
    if(style==='block'&&courier){
      if(actor.id==='alpha')score+=(dist(actor,obj.exit)-dist(me,obj.exit))*120+(dist(me,obj.exit)===0?500:0);
      if(actor.id==='ally-03')score+=(dist(actor,obj.exit)-dist(me,obj.exit))*35;
      if(act.skillId?.includes('slow')||act.skillId?.includes('hamstring'))score+=35;
    }
    if(style==='ignore'&&courier){
      score+=dist(me,courier)*22;
      if(act.targetId===courier.id)score-=2000;
    }
    if(cell)for(const t of pending)if(t.targetUnitId===actor.id&&t.targetTile&&dist(actor,t.targetTile)===0&&dist(me,t.targetTile)>0)score+=35;
    if(applied)for(const u of applied.state.units){
     const prev=state.units.find(w=>w.id===u.id);if(!prev)continue;
     const add=u.statuses.filter(s=>!prev.statuses.some(t=>s.type===t.type));
     if(u.team==='enemy'){if(courier&&u.id===courier.id)score+=(prev.hp-u.hp)*4+add.length*25+(u.defeated&&!prev.defeated?900:0);score+=(prev.hp-u.hp)*(hold&&dist(prev,hold)<=radius+1?2.2:1.15)+(u.defeated&&!prev.defeated?(hold&&dist(prev,hold)<=radius?90:25):0)+add.length*10;if(act.skillId?.endsWith(':field')&&add.length)score+=25;}
     else{score+=(u.hp-prev.hp)*1.1+add.length*8;if(act.skillId?.endsWith(':field')&&(u.hp>prev.hp||add.length))score+=25;
      
     }
    }
    if(style==='rush'&&act.type==='skill'&&['u02-suppress','u03-pack','u03-mend','alpha-howl'].includes(act.skillId))score-=1000;
    if(score>best.score)best={score,cell,act};
   }
  }
  assert(best.act);
  for(const cmd of [...(best.cell?[{type:'move',c:best.cell.c,r:best.cell.r}]:[]),best.act]){
   if(x.battle.outcome!=='ongoing')break;
   const actor=x.battle.activeId;x=step(x,cmd);actions.push({actor,cmd});
   if(cmd.type==='skill'&&cmd.skillId.includes('alpha-howl'))for(const frame of x.frames??[])for(const u of frame.battle.units)if(u.team==='ally'&&u.id!==actor)for(const st of u.statuses)if(st.type==='DEF_UP'&&st.value===.12&&!buffs.some(x=>x.unit===u.id))buffs.push({unit:u.id,skill:cmd.skillId,status:st,turn:frame.battle.unitTurn,round:frame.battle.round});
  }
 }
 writeFileSync(out,JSON.stringify({style,actions,buffs,initial,result:x.battle.results,outcome:x.battle.outcome,report:x.report,final:x.battle},null,2));
 assert.notEqual(x.battle.outcome,'ongoing');
 console.log('ACTUAL_ACCEPTED_BUILD_PLAY_TRACE',x.battle.results,buffs);
}finally{await srv.close()}
