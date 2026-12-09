import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const file=process.argv[2];
if(!file)throw Error("Usage: node verify.mjs <matrix.json>");
const matrix=JSON.parse(readFileSync(file));
const get=(mission,build,policy,petRole)=>
  matrix.find(r=>r.mission===mission&&r.build===build&&r.policy===policy&&(r.petRole??undefined)===petRole);
const economy=matrix.filter(r=>!r.petRole);
const missions={
  "dead-relay-hold":"HOLD","dead-relay-hold:no-trace":"HOLD","field-relay-recovery":"RECOVER",
  "field-relay-intercept":"INTERCEPT","field-squad-survival:south":"SURVIVE",
};
assert.equal(economy.length,60);
assert.equal(matrix.filter(r=>r.petRole).length,9);
for(const [mission,goal] of Object.entries(missions)){
  const anchor=get(mission,"reach","fire");
  for(const build of ["reach","control","guard"])for(const policy of ["fire","control","objective","guard"]){
    const r=get(mission,build,policy);
    assert(r,mission+"/"+build+"/"+policy);
    assert.equal(r.spent,12);
    assert.equal(r.objectiveType,goal);
    assert.deepEqual(r.first,anchor.first,mission+" must have identical effective stats and starts");
    assert.deepEqual(r.run.combatProfileV2,anchor.run.combatProfileV2);
    assert.deepEqual(r.run.combatProfileV3,anchor.run.combatProfileV3);
    assert.equal(r.outcome,"victory");
    assert(r.actions.length>0);
  }
}
const holdA=get("dead-relay-hold","reach","control"),holdB=get("dead-relay-hold","control","control");
assert(holdA.result.turns<holdB.result.turns,"Reach has positioning value when Courier Trace provides a shorter route");
assert(get("dead-relay-hold:no-trace","control","control").result.turns<
  get("dead-relay-hold:no-trace","reach","control").result.turns,"Control reverses the matchup without Courier Trace");
for(const build of ["reach","guard","control"]){
  const byForce=get("field-squad-survival:south",build,"fire"), byControl=get("field-squad-survival:south",build,"control");
  assert(byControl.result.damageTaken<byForce.result.damageTaken);
  assert.equal(byControl.result.turns,byForce.result.turns);
}
const recoverPair=get("field-relay-recovery","control","control");
const recoverAttack=get("field-relay-recovery","control","fire");
assert(recoverPair.actions.some(({cmd})=>cmd.type==="recover"));
assert(recoverPair.result.turns<recoverAttack.result.turns);
const holdPets=["feral","trickster","mystic"].map(role=>get("dead-relay-hold","guard","guard",role));
for(const [i,skill] of ["pet-brace","pet-hamstring","pet-dampen"].entries()){
  assert.deepEqual(holdPets[i].first,holdPets[0].first);
  assert(holdPets[i].actions.some(({cmd})=>cmd.skillId===skill));
}
console.log("PASS 69 controlled runs / 4 objective types: equal starts and budget, crossover, objective play, mitigation and real companion skills");
