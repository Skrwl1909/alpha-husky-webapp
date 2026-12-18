import assert from "node:assert/strict";
import { confirmedBeat } from "../tactical-ops-src/ui/combatPresentation/confirmedBeat.ts";

const target = {type: "damage", unitId: "receiver", amount: 7};
const from = {c: 1, r: 2};
assert.deepEqual(confirmedBeat(target,{contact:"alpha_strike",from}),{kind:"frost",grade:"normal",from});
assert.deepEqual(confirmedBeat(target,{contact:"alpha_rend",defeat:true}),{kind:"steel",grade:"decisive"});
assert.equal(confirmedBeat(target,{contact:"cnc_pressure"}).kind,"precision");
assert.equal(confirmedBeat(target,{contact:"pet_hamstring"}).kind,"claw");
assert.equal(confirmedBeat(target,{hostile:true,contact:"alpha_strike"}).kind,"machine");
assert.equal(confirmedBeat(target,{contact:"constructor"}).kind,"kinetic");
assert.equal(confirmedBeat(target,{hasHowl:true}),undefined);
assert.deepEqual(confirmedBeat(target,{bleed:true}),{kind:"bleed",grade:"normal"});
assert.deepEqual(confirmedBeat(target,{bleed:true,defeat:true}),{kind:"bleed",grade:"decisive"});
assert.deepEqual(confirmedBeat({...target,type:"status",text:"BLEED"},{defeat:true}),{kind:"bleed",grade:"normal"});
for (const amount of [0,-1,Infinity,NaN,undefined,"7"]) {
  assert.equal(confirmedBeat({...target,amount},{defeat:true}),undefined);
  assert.equal(confirmedBeat({...target,amount,type:"heal"},{}),undefined);
}
assert.equal(confirmedBeat({...target,unitId:undefined},{defeat:true}),undefined);
assert.deepEqual(confirmedBeat({...target,type:"heal"},{contact:"alpha_rend"}),{kind:"mend",grade:"normal"});
for (const [label, kind] of [["GUARD","guard"],["DEF UP","guard"],["PACK LINK · GUARD","guard"],["SPD DOWN","slow"],["ATK DOWN","pressure"],["DEF DOWN","pressure"]]) {
  assert.deepEqual(confirmedBeat({...target,type:"status",text:label},{}),{kind,grade:"normal"});
  assert.equal(confirmedBeat({...target,type:"status",text:label},{hasHowl:true}),undefined);
}
for (const ev of [{type:"expire",text:"GUARD"},{type:"defeat"},{type:"status",text:"ATK UP"},{type:"miss"},{type:"critical"}])
  assert.equal(confirmedBeat({...target,...ev},{defeat:true}),undefined);
console.log("CONFIRMED_BEAT_V3_PASS: contact identity, guards, suppression and no synthetic events");
