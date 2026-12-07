import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {createServer} from "vite";
const [reportPath,worker]=process.argv.slice(2);
const rows=JSON.parse(readFileSync(reportPath,"utf8"));
const srv=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:"custom"});
try {
 const {setup}=await srv.ssrLoadModule("/tools/core-consolidation/fixtures.ts");
 const {coreGameplayProfile}=await srv.ssrLoadModule("/tactical-ops-src/combat/coreGameplayPolicy.ts");
 const {getSkill}=await srv.ssrLoadModule("/tactical-ops-src/data/skills.ts");
 assert.equal(getSkill("pet-brace:mastery:PET:3:A").maxRange,2);
 assert.equal(getSkill("pet-dampen:mastery:PET:4:B:veteran").cooldownMax,4);
 assert.throws(()=>getSkill("pet-dampen:mastery:PET:3:B"));
 assert.equal(coreGameplayProfile("field-squad-survival",2,{directiveSet:"pursuit",directiveTier:"advanced",reportVersion:3}),null);
 let passages=0,commands=0;
 for(const row of rows.filter(t=>
    (t.mission.startsWith("dead-relay-hold")&&t.arm==="S" || t.mission==="field-relay-intercept"&&t.arm==="S" ||
     t.mission==="field-squad-survival:south"&&t.arm==="P") &&
    (t.profile==="fresh" || t.profile==="advanced"&&t.policy==="control"&&(t.petRole||t.build==="control")))){
   const [id,scenario]=row.mission.split(":");
   const {run}=setup("dead-relay-hold",row.profile,row.build,row.petChoice);
   run.missionId=id;run.rulesContract={...run.rulesContract,missionId:id,missionRevision:2};
   if (row.petRole)run.corePetArchetype=row.petRole;
   if(scenario==="no-trace")run.campaignContext.courierTraceAcquired=false;
   if(id.startsWith("field-")){
     delete run.campaignContext;
     run.fieldContext={cycleId:7,pressure:2,approach:"standard",reportVersion:3,directiveTier:"advanced",directiveSet:scenario==="south"?"attrition":"pursuit"};
     if(run.playerGrowth){
       const digest="a".repeat(64);
       run.powerProjection={version:"tactical-power-projection-p2.v1",activation:"LAB_ONLY",canonicalSnapshotId:digest,
         initiativeSource:"tactical-combat-profile-v3",legacyProfileId:digest,alpha:run.combatProfileV3.alpha,
         gearImpactPolicy:"included-in-canonical-attributes-no-v31-carry",projectionId:digest};
     }
   }
   const invoke=(snapshot,command)=>{
      const p=spawnSync(process.execPath,[worker],{input:JSON.stringify({encounter:run,snapshot,command}),encoding:"utf-8",maxBuffer:4<<20});
      assert.equal(p.status,0,p.stderr); return JSON.parse(p.stdout);
   };
   let x=invoke(null,null);
   for(const [i,{cmd}] of row.actions.entries()){
     const saved=Object.fromEntries(["battle","cycle","statusSequence","projectionId"].filter(k=>k in x).map(k=>[k,x[k]]));
     x=invoke(saved,cmd);assert(x,JSON.stringify({mission:row.mission,profile:row.profile,policy:row.policy,role:row.petRole,i,cmd}));
     if (i===3) assert.deepEqual(invoke(JSON.parse(JSON.stringify(saved)),cmd),x,"persisted replay must be deterministic");
     commands++;
   }
   assert.deepEqual(x.battle.results,row.result,{mission:row.mission,policy:row.policy,role:row.petRole});
   assert.equal(x.report?.victory,row.outcome==="victory");
   passages++;
   console.log("PASS",row.mission,row.profile,row.policy,row.petRole??"-",row.petChoice??"-");
 }
 assert(passages>=30);
 console.log(`PASS ${passages} full compiled-worker battles and ${commands} commands, including resume and reports`);
}finally{await srv.close();}
