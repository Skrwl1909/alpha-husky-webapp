import assert from "node:assert/strict";
import {readFileSync,writeFileSync} from "node:fs";
import {workerFrom,freeze} from "./worker.mjs";

const [matrixPath,workerDir,outputPath]=process.argv.slice(2);
if(!matrixPath||!workerDir)throw new Error("Usage: node replay.mjs <matrix.json> <existing-QA-worker-dir> [output.json]");
const rows=JSON.parse(readFileSync(matrixPath)).filter(t=>!process.env.MISSIONS||process.env.MISSIONS.split(",").includes(t.mission));
assert(rows.length,"no matching replay cases");
const matchStarts=new Map();
const output=[];
let commands=0;
for(const trial of rows){
  const {run,mission,policy,build,petRole,first,result,spent,actions}=trial;
  const tag=[mission,build,policy,petRole].filter(Boolean).join("/");
  const {invoke,sha}=workerFrom(workerDir,run.missionId);
  assert.equal(spent,12,tag);
  let next=invoke(run,null,null);
  assert.deepEqual(next.battle.units.map(({id,hp,atk,def,spd,c,r})=>({id,hp,atk,def,spd,c,r})),first,tag+" source/worker start mismatch");
  const start=matchStarts.get(mission+"|"+!!petRole);
  if(start)assert.deepEqual(first,start,tag+" unmatched A/B power, coordinates or lineup");
  else matchStarts.set(mission+"|"+!!petRole,first);
  for(const [i,{actor,cmd}] of actions.entries()){
    const prior=freeze(next);
    assert.equal(prior.battle.activeId,actor,tag);
    next=invoke(run,prior,cmd);
    assert(next,tag+" rejected "+JSON.stringify(cmd));
    if(i===3)assert.deepEqual(invoke(run,JSON.parse(JSON.stringify(prior)),cmd),next,tag+" resume");
    commands++;
  }
  assert.deepEqual(next.battle.results,result,tag+" source/worker terminal mismatch");
  assert.equal(next.report.victory,trial.outcome==="victory",tag);
  output.push({tag,sha,first,result,report:next.report,commands:actions.length});
  console.log("PASS",tag,result.turns,result.damageTaken,next.battle.hostilesEliminated,actions.length);
}
console.log("PASS",rows.length,"exact worker tapes",commands,"legal commands; matched stats/start and command-4 resume");
if(outputPath)writeFileSync(outputPath,JSON.stringify(output,null,2)+"\n");
