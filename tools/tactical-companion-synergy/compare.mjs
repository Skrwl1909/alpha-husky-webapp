/** Offline paired experiment over the existing #384 authority worker, never writes a save or reward. */
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {createServer} from "vite";
import {freeze,workerFrom} from "../tactical-build-diversity/worker.mjs";

const [, , output, workerDirectory] = process.argv;
const roles = {feral:"pet-brace",trickster:"pet-hamstring",mystic:"pet-dampen"};
const layouts = [
  ["field-relay-intercept", "INTERCEPT", "pursuit", ["pursue","screen","support","trap"]],
  ["dead-relay-hold", "HOLD", null, ["screen","support"]],
  ["field-squad-survival", "SURVIVE", "attrition", ["screen","support","reserve"]],
];
const distance = (a,b) => Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
const wire = v => JSON.parse(JSON.stringify(v));
const isRoleSkill = id => Object.values(roles).some(base => id?.startsWith(base));
const srv = await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
try {
  const {setup}=await srv.ssrLoadModule("/tools/tactical-build-diversity/fixtures.ts");
  const {stepCampaign}=await srv.ssrLoadModule("/tactical-ops-src/combat/campaignAuthority.ts");
  const {stepRecover}=await srv.ssrLoadModule("/tactical-ops-src/combat/recoverAuthority.ts");
  const {planCoordinatedEnemy}=await srv.ssrLoadModule("/tactical-ops-src/combat/squadCoordination.ts");
  const {coreGameplayProfile}=await srv.ssrLoadModule("/tactical-ops-src/combat/coreGameplayPolicy.ts");
  const {tryMove,trySkill,reachableCells,availableSkills,skillNeedsTargetPick,chebyshev}=await srv.ssrLoadModule("/tactical-ops-src/combat/index.ts");

  function fixture(mission, directive, role) {
    const {run,spent}=setup("dead-relay-hold","advanced","guard","B");
    assert.equal(spent,12);
    run.missionId=mission;
    run.corePetArchetype=role;
    run.rulesContract={...run.rulesContract,missionId:mission};
    if (directive) {
      delete run.campaignContext;
      run.fieldContext={cycleId:7,pressure:2,approach:"standard",reportVersion:3,directiveTier:"advanced",directiveSet:directive};
      const digest="a".repeat(64);
      run.powerProjection={version:"tactical-power-projection-p2.v1",activation:"LAB_ONLY",
        canonicalSnapshotId:digest, initiativeSource:"tactical-combat-profile-v3",legacyProfileId:digest,
        alpha:run.combatProfileV3.alpha,gearImpactPolicy:"included-in-canonical-attributes-no-v31-carry",projectionId:digest};
    }
    return run;
  }

  function choose(b,pending,policy,use,kind,hasTargetedCourier) {
    const u=b.units.find(unit=>unit.id===b.activeId);
    const allies=b.units.filter(unit=>unit.team==="ally"&&!unit.defeated);
    const enemies=b.units.filter(unit=>unit.team==="enemy"&&!unit.defeated);
    const courier=enemies.find(unit=>unit.id==="courier");
    const pet=u.id.startsWith("pet:");
    const centre=b.objective.terminal??b.objective.exit;
    const ownTargets=pending.filter(threat=>threat.targetUnitId===u.id);
    const objectiveRadius=b.objective.holderRadius??b.objective.radius??0;
    let best;
    for(const dest of [null,...reachableCells(u,b.units)]){
      const move=dest?tryMove(b,dest.c,dest.r):null;
      if(dest&&!move?.ok)continue;
      const moved=move?.state??b;
      const actor=moved.units.find(v=>v.id===u.id);
      const threatSource=id=>pending.find(t=>t.enemyId===id);
      let position=-(dest?.c??0)*.0001-(dest?.r??0)*.00001-(dest?.cost??0)*.01-(dest?.c===u.c&&dest?.r===u.r?20:0);
      if(centre&&kind==="INTERCEPT") {
        const endOccupied=allies.some(v=>v.id!==u.id&&distance(v,centre)===0);
        if((policy==="screen"&&pet&&!endOccupied)|| (policy==="support"&&u.id==="alpha"&&!endOccupied)) position+=distance(actor,centre)===0?35:-distance(actor,centre)*7;
        else if (policy==="trap"&&pet) {
          const waypoint={c:courier.c,r:Math.min(centre.r,courier.r+3)};
          position-=distance(actor,waypoint)*7;
        } else position-=distance(actor,courier??centre)*(policy==="pursue"?5:3);
      } else if(centre&&kind==="HOLD"){
        const otherHolder=allies.some(v=>v.id!==u.id&&distance(v,centre)<=objectiveRadius);
        if((policy==="screen"&&pet&&!otherHolder)||(!otherHolder&&policy==="support")) position+=distance(actor,centre)<=objectiveRadius?32:-distance(actor,centre)*5;
        else if(enemies.length)position-=Math.min(...enemies.map(v=>distance(actor,v)))*2;
      } else if(enemies.length){
        const closest=Math.min(...enemies.map(v=>distance(actor,v)));
        position+=["screen","reserve"].includes(policy)&&pet? (closest===1?8:-closest*2):Math.min(closest,4)*2;
      }
      if(dest) position+=ownTargets.filter(t=>t.targetTile&&distance(u,t.targetTile)===0&&distance(actor,t.targetTile)>0).length*23;
      const actions=[{type:"skip"},...availableSkills(moved,actor).filter(s=>s.ready).flatMap(s=>
        skillNeedsTargetPick(s)?s.targets.map(targetId=>({type:"skill",skillId:s.id,targetId})):[{type:"skill",skillId:s.id}])];
      for(const act of actions){
        if(pet&&isRoleSkill(act.skillId)&&((policy==="reserve"&&act.targetId!=="field-reinforcement")||use==="bite"||use==="same-bite"||(use==="off-target"&&act.targetId==="courier")||(use==="on-target"&&act.targetId!=="courier")))continue;
        const result=act.type==="skip"?null:trySkill(moved,act.skillId,act.targetId);
        if(result&&!result.ok)continue;
        let score=position;
        if(result)for(const event of result.events){
          const target=moved.units.find(v=>v.id===event.unitId);
          const onCourier=target?.id===courier?.id&&courier;
          if(event.type==="damage"&&target?.team==="enemy")score+=(event.amount??0)*(onCourier?(policy==="pursue"?3:policy==="trap"&&!pet&&!hasTargetedCourier&&b.round<=3?0.05:2):1);
          if(event.type==="defeat"&&target?.team==="enemy")score+=onCourier?1000:35;
          if(event.type==="heal"&&target?.team==="ally")score+=(event.amount??0)*(policy==="support"?2.0:1.5);
          if(event.type==="status"&&target?.team==="enemy")score+=policy==="support"?12:6;
          if(event.type==="status"&&target?.team==="ally")score+=ownTargets.length?10:3;
        }
        const tar=moved.units.find(v=>v.id===act.targetId);
        if(pet&&isRoleSkill(act.skillId)){
          const relevant=act.skillId.startsWith("pet-hamstring") ? (tar?.id==="courier"?30:0)
             : act.skillId.startsWith("pet-dampen") ? (threatSource(tar?.id)?25:tar?.id==="courier"?2:12)
             : (ownTargets.length||enemies.some(e=>chebyshev(e,actor)<=1)?20:5);
          score+=use==="off-target" ? 25 : relevant+9;
        } else if(pet&&use==="same-bite"&&act.skillId==="pet-bite"&&act.targetId==="courier"&&availableSkills(moved,actor).some(a=>isRoleSkill(a.id)&&a.ready&&a.targets.includes("courier")))score+=39;
        else if(act.targetId&&threatSource(act.targetId)&&act.skillId?.includes("suppress"))score+=30;
        if(!best||score>best.score)best={score,cmds:[...(dest?[{type:"move",c:dest.c,r:dest.r}]:[]),act]};
      }
    }
    return best.cmds;
  }

  function trial(mission,kind,directive,role,policy,use) {
    const run=fixture(mission,directive,role);
    const planner=planCoordinatedEnemy;
    const {cadence}=coreGameplayProfile(mission,run.rulesContract.missionRevision,run.fieldContext);
    const local=(saved,command)=>directive
      ? stepRecover(run,saved,command,run.powerProjection,{planner,houndsCadence:cadence,petRole:role,family:"verified-field"})
      : stepCampaign(run,saved,command,planner,cadence,role);
    const worker=workerDirectory?workerFrom(workerDirectory,mission):null;
    function step(saved,cmd){
      const v=local(saved,cmd);
      assert(v,"source rejected "+JSON.stringify(cmd));
      if(!worker)return v;
      const exact=worker.invoke(run,saved??null,cmd??null);
      assert(exact,"release worker rejected "+JSON.stringify(cmd));
      assert.deepEqual(exact.battle,wire(v.battle),"release worker and source battle diverged");
      assert.deepEqual(exact.report,wire(v.report),"release worker and source terminal report diverged");
      assert.deepEqual(exact.frames,wire(v.frames),"release worker and source frames diverged");
      return exact;
    }
    let v=step();
    const matchedStart=structuredClone(v.battle);
    const pet=matchedStart.units.find(unit=>unit.id.startsWith("pet:"));
    assert(pet.skillIds.includes(roles[role]));
    pet.skillIds=pet.skillIds.map(id=>id===roles[role]?"A2":id);
    pet.cooldowns.A2=pet.cooldowns[roles[role]];
    delete pet.cooldowns[roles[role]];
    let prev=v.battle;
    const metrics={enemyActivations:0,effectiveEnemyActivations:0,courierActivations:0,courierMoves:0,
      courierAdvance:0,courierExitBlockedActivations:0,petActivations:0,forks:[],skills:{},roleUses:[],victimHp:{},guardHits:0,dampenHits:0,actions:[]};
    let hasTargetedCourier=false;
    for(let i=0;i<90&&v.battle.outcome==="ongoing";i++){
      const actor=v.battle.units.find(unit=>unit.id===v.battle.activeId);
      if(actor.id.startsWith("pet:"))metrics.petActivations++;
      for(const cmd of choose(v.battle,v.cycle.pending.map(t=>t.plan),policy,use,kind,hasTargetedCourier)){
        if(v.battle.outcome!=="ongoing")break;
        const snapshot=structuredClone(freeze(v));
        v=step(snapshot,cmd);
        if(cmd.targetId==="courier"&&actor.id===pet.id&&(isRoleSkill(cmd.skillId)||use==="same-bite"))hasTargetedCourier=true;
        if(cmd.type==="skill"&&actor.id===pet.id&&isRoleSkill(cmd.skillId)) {
          const bite={...cmd,skillId:"pet-bite"};
          const alt=step(snapshot,bite);
          const resultOf=result=>({
            outcome:result.battle.outcome, next:result.battle.activeId,
            enemyTurns:result.frames.filter((f,j)=> {
              const prior=result.frames[j-1]?.battle??snapshot.battle;
              return f.battle.unitTurn!==prior.unitTurn && prior.units.some(u=>u.id===prior.activeId&&u.team==="enemy");
            }).length,
            damage:result.battle.damageTaken-snapshot.battle.damageTaken,
            courierHp:result.battle.units.find(v=>v.id==="courier")?.hp,
            courierMeter:result.battle.units.find(v=>v.id==="courier")?.meter,
          });
          metrics.forks.push({round:snapshot.battle.round,target:cmd.targetId,skill:cmd.skillId,
            position:{c:snapshot.battle.units.find(u=>u.id===actor.id).c,r:snapshot.battle.units.find(u=>u.id===actor.id).r},
            A2:resultOf(v),BITE:resultOf(alt)});
        }
        if(metrics.actions.length===3){
          const again=worker?worker.invoke(run,JSON.parse(JSON.stringify(snapshot)),cmd):local(JSON.parse(JSON.stringify(snapshot)),cmd);
          assert.deepEqual(wire(again),wire(v),"serialized resume mismatch");
        }
        const eventDelta=[];
        for(const frame of v.frames){
          const oldActor=prev.units.find(unit=>unit.id===prev.activeId);
          const advance=frame.battle.unitTurn!==prev.unitTurn;
          if(oldActor?.team==="enemy"&&advance){
            metrics.enemyActivations++;
            if(oldActor.id==="courier"){
              metrics.courierActivations++;
              const exit=prev.objective?.exit;
              if(exit&&prev.units.some(u=>u.team==="ally"&&!u.defeated&&distance(u,exit)===0))metrics.courierExitBlockedActivations++;
            }
          }
          const effects=frame.events.filter(e=>["damage","status"].includes(e.type)&&prev.units.find(t=>t.id===e.unitId)?.team==="ally");
          if(oldActor?.team==="enemy"&&effects.length){
            metrics.effectiveEnemyActivations++;
            for(const event of effects.filter(e=>e.type==="damage")){
              const target=prev.units.find(u=>u.id===event.unitId);
              metrics.victimHp[target.id]=(metrics.victimHp[target.id]??0)+(event.amount??0);
              if(target.id===pet.id&&target.statuses.some(s=>s.type==="GUARD"&&s.source.startsWith("pet-brace")))metrics.guardHits++;
              if(oldActor.statuses.some(s=>s.type==="ATK_DOWN"&&s.source.startsWith("pet-dampen")))metrics.dampenHits++;
            }
          }
          if(oldActor?.id==="courier"&&prev.objective?.exit) {
            const courier=frame.battle.units.find(u=>u.id==="courier");
            if(distance(courier,oldActor)!==0) {
              metrics.courierMoves++;
              metrics.courierAdvance+=distance(oldActor,prev.objective.exit)-distance(courier,prev.objective.exit);
            }
          }
          if(frame.skillId&&oldActor?.team==="ally"){
            metrics.skills[frame.skillId]=(metrics.skills[frame.skillId]??0)+1;
            if(isRoleSkill(frame.skillId))metrics.roleUses.push({round:frame.battle.round,target:cmd.targetId,
              effects:frame.events.filter(e=>e.type==="status").map(({unitId,text})=>({unitId,text}))});
          }
          eventDelta.push(...frame.events.filter(e=>["damage","status","defeat"].includes(e.type)).map(e=>[oldActor?.id,e.type,e.unitId,e.amount??e.text]));
          prev=frame.battle;
        }
        metrics.actions.push({actor:actor.id,cmd,round:snapshot.battle.round,effects:eventDelta});
      }
    }
    assert.notEqual(v.battle.outcome,"ongoing","trial did not terminate");
    return {run,mission,kind,role,policy,use,...metrics,outcome:v.battle.outcome,results:v.battle.results,
      report:v.report,workerSha:worker?.sha??null,courierFinal:v.battle.units.find(u=>u.id==="courier")?.hp,matchedStart};
  }

  const rows=[];
  for(const [mission,kind,directive,policies] of layouts){
    for(const role of Object.keys(roles))for(const policy of policies){
      for(const use of ["situational","bite",...(kind==="INTERCEPT"&&policy==="trap"?["off-target","on-target","same-bite"]:[])]){
        const row=trial(mission,kind,directive,role,policy,use);
        const peer=rows.find(t=>t.mission===mission);
        if(peer)assert.deepEqual(row.matchedStart,peer.matchedStart,"mismatched initial board, stats or route");
        rows.push(row);
        console.log(kind,role,policy,use,row.outcome,row.results.turns,row.results.damageTaken,row.enemyActivations,row.effectiveEnemyActivations,row.roleUses.map(x=>x.target).join(","));
      }
    }
  }
  assert.equal(rows.length,63);
  for(const kind of layouts.map(row=>row[1])) for(const role of Object.keys(roles)) {
    assert(rows.some(r=>r.kind===kind&&r.role===role&&r.roleUses.length),"missing live ability execution");
  }
  assert(rows.filter(r=>r.use==="bite").every(r=>r.roleUses.length===0),"A2 leaked into reference group");
  assert(rows.filter(r=>r.use==="off-target").every(r=>r.roleUses.every(t=>t.target!=="courier")),"off-target A2 policy violated");
  assert(rows.filter(r=>r.use==="on-target").every(r=>r.roleUses.some(t=>t.target==="courier")),"trap did not supply all three real A2 opportunities against the courier");
  const at=(role,use)=>rows.find(r=>r.kind==="INTERCEPT"&&r.policy==="trap"&&r.role===role&&r.use===use);
  for(const role of Object.keys(roles)){
    const a=at(role,"on-target"),b=at(role,"same-bite"),i=a.actions.findIndex(t=>t.cmd.targetId==="courier"&&isRoleSkill(t.cmd.skillId));
    assert(i>=0);
    assert.deepEqual(a.actions.slice(0,i),b.actions.slice(0,i),"decision-fork prefixes differ");
    assert.deepEqual(b.actions[i].cmd,{...a.actions[i].cmd,skillId:"pet-bite"},"counterfactual did not substitute one legal command");
  }
  // Specific causal checks, not a universal recommendation to use each A2 on every activation.
  const ham=at("trickster","on-target").forks.find(f=>f.target==="courier");
  assert(ham.A2.courierMeter<ham.BITE.courierMeter,"Hamstring must affect actual initiative, not just emit text");
  assert.equal(at("trickster","on-target").results.turns,at("trickster","same-bite").results.turns,
    "the initiative advantage did not shorten the current matched trap");
  const support=(role,use)=>rows.find(r=>r.kind==="INTERCEPT"&&r.policy==="support"&&r.role===role&&r.use===use);
  for(const role of Object.keys(roles)){
    const a=support(role,"situational"),b=support(role,"bite"),i=a.actions.findIndex(t=>isRoleSkill(t.cmd.skillId));
    assert.deepEqual(a.actions.slice(0,i),b.actions.slice(0,i),"support histories before A2 diverged");
    assert.deepEqual(b.actions[i].cmd,{...a.actions[i].cmd,skillId:"pet-bite"});
  }
  assert(support("mystic","situational").dampenHits>0,"missing actual enemy hit with the PET debuff active");
  assert(support("mystic","situational").results.damageTaken<support("mystic","bite").results.damageTaken);
  const reserve=(role,use)=>rows.find(r=>r.kind==="SURVIVE"&&r.policy==="reserve"&&r.role===role&&r.use===use);
  assert(reserve("feral","situational").guardHits>0,"no real incoming hit with Brace active");
  assert(reserve("feral","bite").results.damageTaken<reserve("feral","situational").results.damageTaken,
    "cost of keeping the reinforcement alive matters");
  if(output)writeFileSync(output,JSON.stringify(rows,null,2)+"\n");
  console.log("PASS",rows.length,"matched terminal trials",rows.reduce((count,row)=>count+row.actions.length,0),"legal commands;",workerDirectory?"exact release worker parity":"source engine");
} finally {await srv.close()}
