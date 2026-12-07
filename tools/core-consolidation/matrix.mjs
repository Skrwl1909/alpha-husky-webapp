import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {createServer} from "vite";
const srv=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
try {
 const {setup}=await srv.ssrLoadModule("/tools/core-consolidation/fixtures.ts");
 const {stepCampaign}=await srv.ssrLoadModule("/tactical-ops-src/combat/campaignAuthority.ts");
 const {stepRecover}=await srv.ssrLoadModule("/tactical-ops-src/combat/recoverAuthority.ts");
 const {chooseAiAction,objectiveTargetScore,aiUsesLegalRules}=await srv.ssrLoadModule("/tactical-ops-src/combat/ai.ts");
 const {coordinateSquad}=await srv.ssrLoadModule("/tactical-ops-src/combat/squadCoordination.ts");
 const ARMS=(process.env.ARMS??"A,R,C,O,P,S").split(",");
 const MISSIONS=["broken-signal-breach","dead-relay-hold","dead-relay-hold:no-trace","dead-relay-guardian",
   "field-squad-survival","field-squad-survival:south","field-relay-intercept","dead-relay-courier",
   "field-relay-hold","field-isolated-hold","field-rearguard"];
 const useMissions=process.env.MISSIONS?.split(",")??MISSIONS;
 const {trySkill,tryMove,reachableCells,availableSkills,skillNeedsTargetPick,chebyshev}=await srv.ssrLoadModule("/tactical-ops-src/combat/index.ts");
 const dist=(a,b)=>Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
 function play(mission,arm,profile,build,policy,petChoice,petRole){
  const [missionId,scenario]=mission.split(":");
  const field=missionId.startsWith("field-");
  const {run,spent}=setup(missionId==="broken-signal-breach"?missionId:"dead-relay-hold",profile,build,petChoice);
  run.missionId=missionId;
  run.rulesContract={...run.rulesContract,missionId,missionRevision:["dead-relay-hold","field-relay-intercept","field-squad-survival"].includes(missionId)?2:1};
  if(scenario==="no-trace")run.campaignContext.courierTraceAcquired=false;
  const coordinated={};
  let power;
  if(field){
    delete run.campaignContext;
    run.fieldContext={cycleId:7,pressure:2,approach:"standard",reportVersion:3,directiveTier:"advanced",directiveSet:scenario==="south"?"attrition":"pursuit"};
    const digest="a".repeat(64);
    power={version:"tactical-power-projection-p2.v1",activation:"LAB_ONLY",canonicalSnapshotId:digest,
      initiativeSource:"tactical-combat-profile-v3",legacyProfileId:digest,alpha:run.combatProfileV3.alpha,
      gearImpactPolicy:"included-in-canonical-attributes-no-v31-carry",projectionId:digest};
  }


  const planner=arm==="A"&&missionId!=="broken-signal-breach"?undefined:(battle)=>{
    const baseline=chooseAiAction(battle);
    const d=coordinateSquad(battle,baseline,objectiveTargetScore);
    if(!d)return baseline;
    assert(aiUsesLegalRules(battle,d.action));
    coordinated[battle.unitTurn+":"+battle.activeId]={reason:d.reason,actor:battle.activeId,action:d.action};
    return d.action;
  };
  const cadence=missionId==="broken-signal-breach"?undefined:arm==="C"?"contained":arm==="O"?"objective":arm==="P"?"pursuit":arm==="S"?"screen":undefined;
  const stepTrial=(saved,command)=>field?stepRecover(run,saved,command,run.playerGrowth?power:undefined,{planner,houndsCadence:cadence,petRole,family:"verified-field"}):stepCampaign(run,saved,command,planner,cadence,petRole);
  let x=stepTrial(),resets=0,last=new Set();
  const activations=new Map(), announcementOwners=new Set(), hitOwners=new Set();
  const actions=[],contact=[],rounds=[],buildEvidence=[],enemySkills={},enemyImpact={},damageEventsByEnemy={},kills=[],deadWithoutImpact=[],announcements=[],responses=[],counterSkillIds=[],effectiveActions=[];
  const first=x.battle.units.map(({id,hp,atk,def,spd,c,r})=>({id,hp,atk,def,spd,c,r}));
  for(let n=0;n<70&&x.battle.outcome==="ongoing";n++){
   const b=x.battle,me=b.units.find(u=>u.id===b.activeId),obj=b.objective;
   const alive=b.units.filter(u=>!u.defeated);
   const enemies=alive.filter(u=>u.team==="enemy").sort((a,b)=>a.hp-b.hp);
   const current=obj?.terminal??(obj?.type==="INTERCEPT"?obj.exit:null);
   const others=alive.filter(u=>u.team==="ally"&&u.id!==me.id);
   const radius=obj?.holderRadius??obj?.radius??0;
   const holderPresent=current&&others.some(u=>dist(u,current)<=radius);
   const required=policy==="objective"||enemies.length<=1||(policy==="control"&&b.round>=3);
   const objective=required&&!holderPresent?current:null;
   const pending=x.cycle.pending.map(t=>t.plan);
   let best={score:-Infinity};
   for(const where of [null,...reachableCells(me,b.units)]){
    const moved=where?tryMove(b,where.c,where.r):null;
    if(where&&!moved?.ok)continue;
    const y=moved?.state||b, unit=y.units.find(u=>u.id===me.id);
    const impact=a=>current?Math.max(0,(obj.radius??0)+1-dist(a,current)):0;
    const position=()=>{
      if(objective){
        const d=dist(unit,objective);return (d<=radius?54:0)-d*9;
      }
      const focus=(policy==="control"&&pending.length?enemies.filter(u=>pending.some(t=>t.enemyId===u.id)):enemies);
      const pool=focus.length?focus:enemies;
      return pool.length?-Math.min(...pool.map(e=>dist(unit,e)))*3:0;
    };
    const choices=[...(obj?.type==="RECOVER"&&current&&dist(unit,current)<=1?[{type:"recover"}]:[]),{type:"skip"},...availableSkills(y,unit).filter(s=>s.ready).flatMap(s=>skillNeedsTargetPick(s)?s.targets.map(targetId=>({type:"skill",skillId:s.id,targetId})):[{type:"skill",skillId:s.id}])];
    for(const act of choices){
      const applied=act.type!=="skill"?null:trySkill(y,act.skillId,act.targetId);
      if(applied&&!applied.ok)continue;
      let gain=act.type==="recover"?70:0;
      if(policy==="control"&&where){
        const leave=pending.filter(t=>{
          if(t.targetUnitId!==unit.id)return false;
          if(t.targetTile)return dist(me,t.targetTile)===0&&dist(unit,t.targetTile)>0;
          const source=b.units.find(u=>u.id===t.enemyId);
          if(!source||!t.predictedEffect.includes("TRACKING"))return false;
          const was=chebyshev(me,source), now=chebyshev(unit,source);
          const [min,max]=t.kind==="JAM"?[1,3]:[2,4];
          return was>=min&&was<=max&&(now<min||now>max);
        }).length;
        gain+=leave*21;
      }
      if(applied)for(const v of applied.state.units){
        const old=y.units.find(w=>w.id===v.id);
        const statuses=v.statuses.filter(s=>!old.statuses.some(t=>t.type===s.type));
        if(v.team==="enemy"){
          const killed=v.defeated&&!old.defeated;
          gain+=(old.hp-v.hp)*(v.id===enemies[0]?.id?1.2:.8)+(killed?22:0);
          if(policy!=="fire"){
            gain+=(old.hp-v.hp)*.22*impact(old);
            if(statuses.length&&!v.defeated)gain+=policy==="control"?14+impact(old)*2:4;
            if(pending.some(t=>t.enemyId===old.id)){
              if(killed)gain+=8;
              if(policy==="control"&&unit.growth?.discipline==="disruptor"&&(act.skillId.includes("suppress")||act.skillId.includes("pressure"))&&applied.events.some(e=>e.type==="status"&&e.unitId===v.id))gain+=37;
            }
          }
        }else{
          const heal=v.hp-old.hp;
          gain+=heal*(policy==="control"?1.5:.45);
          if(statuses.length)gain+=policy==="control"?(pending.some(t=>t.targetUnitId===v.id)?16:7):0;
        }
      }
      const score=position()+gain+(where?-.45:0);
      if(score>best.score)best={score,where,act};
    }
   }
   assert(best.act,JSON.stringify(me));
   for(const cmd of [...(best.where?[{type:"move",c:best.where.c,r:best.where.r}]:[]),best.act]){
    const before=x.battle;
    if(before.outcome!=="ongoing")break;
    x=stepTrial(JSON.parse(JSON.stringify(x)),cmd);
    assert(x,JSON.stringify(cmd));
    let prev=before;
    for(const f of x.frames){
       const next=f.battle,actor=prev.units.find(u=>u.id===prev.activeId);
       if(actor?.team==="enemy"&&prev.unitTurn!==next.unitTurn) activations.set(prev.unitTurn,actor.id);
       const was=new Map(last);const coming=new Map(f.threats.map(t=>[t.id,t]));
       for(const [id,t] of coming)if(!was.has(id)){announcementOwners.add(t.enemyId);announcements.push({id,enemy:t.enemyId,round:next.round,turn:next.unitTurn,kind:t.kind,name:t.predictedEffect});enemyImpact[t.enemyId]=true;}
       for(const [id,t] of was)if(!coming.has(id)&&actor?.team==="ally"){
         const event=f.events.some(e=>e.type==="defeat"&&e.unitId===t.enemyId)?"kill":f.interrupted?"control":f.events.some(e=>e.type==="move"&&e.unitId===t.targetUnitId)?"reposition":"other";
         if(event!=="other")responses.push({id,event,actor:actor.id,skill:f.skillId,round:next.round,turn:next.unitTurn});
       }
       const affect=f.events.filter(e=>["damage","status"].includes(e.type)&&next.units.find(u=>u.id===e.unitId)?.team==="ally");
       if(actor?.team==="enemy"&&f.skillId&&affect.length){
         hitOwners.add(actor.id);contact.push({id:actor.id,round:next.round,turn:next.unitTurn,skill:f.skillId,impact:affect.map(e=>e.type),damage:affect.filter(e=>e.type==="damage").reduce((s,e)=>s+(e.amount??0),0)});
         enemyImpact[actor.id]=true;
         enemySkills[f.skillId]=(enemySkills[f.skillId]||0)+1;
       }
       if(actor?.team==="ally"&&f.skillId){
         const useful=f.events.filter(e=>e.type==="status"||e.type==="heal");
         const damaged=f.events.some(e=>e.type==="damage");
         if(useful.length&&!damaged)effectiveActions.push({skill:f.skillId,round:next.round,units:useful.map(e=>e.unitId)});
         if(f.interrupted)counterSkillIds.push(f.skillId);
         for(const event of f.events)if(event.type==="damage"&&next.units.find(u=>u.id===event.unitId)?.team==="enemy")
           damageEventsByEnemy[event.unitId]=(damageEventsByEnemy[event.unitId]||0)+1;
         buildEvidence.push(...f.events.filter(e=>e.buildEvidence).map(e=>e.buildEvidence));
       }
       for(const u of next.units)if(u.team==="enemy"&&u.defeated&&!prev.units.find(v=>v.id===u.id)?.defeated){
         kills.push({unit:u.id,alliedSkillDamageEvents:damageEventsByEnemy[u.id]??0,hadWarningOrEffect:!!enemyImpact[u.id],acted:hitOwners.has(u.id),announced:announcementOwners.has(u.id),opportunities:[...activations.values()].filter(v=>v===u.id).length});
         if(!enemyImpact[u.id])deadWithoutImpact.push(u.id);
       }
       if((next.objective?.progress??0)<(prev.objective?.progress??0))resets++;
       if(next.round!==prev.round)rounds.push([next.round,next.objective?.progress??null,next.damageTaken]);
       prev=next;
       last=coming;
    }
    actions.push({cmd,actor:before.activeId,round:before.round});
   }
  }
  const threats=[...announcements,...contact].sort((a,b)=>a.turn-b.turn);
  return {mission,arm,profile,build,spent,policy,petChoice,petRole,first,outcome:x.battle.outcome,result:x.battle.results,
   rounds,resets,enemyActivations:activations.size,coordinated:Object.values(coordinated),contact,firstThreat:threats[0]??null,enemyImpactActions:contact.length,enemySkills,
   telegraphs:announcements.length,responses,kills,deadWithoutImpact,utilityActions:effectiveActions,buildEvidence,counterSkillIds,actions};
 }
 const out=[];
 for(const mission of useMissions)for(const arm of ARMS)
  for(const profile of ["fresh","partial","advanced"])
   for(const build of (profile==="fresh"?["base"]:["base","control","reach"]))
    for(const policy of ["fire","control","objective"]){
      const trial=play(mission,arm,profile,build,policy);out.push(trial);
      console.log(mission,arm,profile,build,policy,trial.outcome,trial.result?.turns,trial.result?.damageTaken,trial.firstThreat?.turn,trial.enemyImpactActions,trial.telegraphs,trial.responses.length,trial.deadWithoutImpact.join(","));
    }
 for(const trial of out.filter(t=>t.arm!=="A")){
  const baseline=out.find(t=>t.mission===trial.mission&&t.profile===trial.profile&&t.build===trial.build&&t.policy===trial.policy&&t.arm==="A");
  assert.deepEqual(trial.first,baseline.first,"behavior-only starts have identical stats and cell positions");
 }
 if (!process.env.SKIP_PETS) for(const petRole of ["feral","trickster","mystic"])for(const petChoice of ["A","B"])for(const policy of ["fire","control","objective"])
   for(const mission of ["dead-relay-hold","dead-relay-hold:no-trace","field-squad-survival","field-squad-survival:south","field-relay-intercept"]){
    const t=play(mission,mission.endsWith(":south")?"P":"S","advanced","control",policy,petChoice,petRole);out.push(t);
    console.log("PET",mission,petRole,petChoice,policy,t.outcome,t.result?.turns,t.result?.damageTaken);
   }
 if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(out,null,2));
} finally {await srv.close()}
