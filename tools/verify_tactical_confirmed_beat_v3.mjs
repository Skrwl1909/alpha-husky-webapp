import assert from "node:assert/strict";
import { createServer } from "vite";
const vite=await createServer({configFile:false,logLevel:"silent",server:{middlewareMode:true,ws:false},appType:"custom"});
try {
 const {confirmedBeat}=await vite.ssrLoadModule("/tactical-ops-src/ui/combatPresentation/confirmedBeat.ts");
 const {SKILLS}=await vite.ssrLoadModule("/tactical-ops-src/data/skills.ts");
 const {STATUS_LABEL}=await vite.ssrLoadModule("/tactical-ops-src/combat/effects.ts");
 const hit={
  "pet-bite":"claw","pet-hamstring":"claw","pet-brace":"claw","pet-dampen":"claw",
  "alpha-strike":"frost","alpha-rend":"steel","alpha-reach-rend":"steel",
  "u02-shot":"precision","u02-burst":"precision","u02-suppress":"precision","u02-lunge-vanguard":"precision",
  "u03-tap":"kinetic","hound-pulse":"machine","hound-aim":"machine","hound-interference":"machine",
  "hostile-strike":"machine","hostile-maul":"machine","leader-strike":"kinetic","leader-crush":"kinetic","leader-intimidate":"kinetic",
 };
 const label={"GUARD":"guard","DEF UP":"guard","BLEED":"bleed","SPD DOWN":"slow","ATK DOWN":"pressure","DEF DOWN":"pressure","ATK UP":"rally","SPD UP":"rally"};
 const target={type:"damage",unitId:"recipient",amount:7};
 const from={c:1,r:2};
 let count=0;
 for(const [skillId,skill] of Object.entries(SKILLS)) {
  for(const effect of skill.effects){
   const type=effect.kind;
   if(!["damage","heal","status"].includes(type)) throw Error(`Unreviewed effect: ${skillId}/${type}`);
   const text=type==="status"?STATUS_LABEL[effect.status]:undefined;
   const expected=type==="damage"?hit[skillId]:type==="heal"?"mend":label[text];
   assert.ok(expected,`${skillId}/${type} ${text}: coverage must be explicit`);
   const context={skillId,from,hasHowl:skillId==="alpha-howl"};
   const mapped=confirmedBeat({...target,type,text},context);
   if(context.hasHowl)assert.equal(mapped,undefined,"Howl uses dedicated accepted recipients, not a duplicate mark");
   else assert.equal(mapped?.kind,expected,`${skillId}/${type} ${text}`);
   count++;
  }
 }
 assert.deepEqual(confirmedBeat(target,{skillId:"alpha-rend:mastery:ALPHA:4:A:veteran",from,defeat:true}),{kind:"steel",grade:"decisive",from});
 assert.deepEqual(confirmedBeat(target,{skillId:"pet-brace:mastery:PET:3:A"}),{kind:"claw",grade:"normal"});
 assert.equal(confirmedBeat(target,{skillId:"constructor"}).kind,"kinetic");
 assert.equal(confirmedBeat(target,{skillId:"unknown",hostile:true}).kind,"machine");
 assert.deepEqual(confirmedBeat(target,{skillId:"alpha-rend",bleed:true}),{kind:"bleed",grade:"normal"});
 assert.equal(confirmedBeat({...target,type:"status",text:"PACK LINK · GUARD"},{}).kind,"guard");
 for(const amount of [0,-1,Infinity,NaN,undefined,"7"]) {
   assert.equal(confirmedBeat({...target,amount},{skillId:"alpha-rend",defeat:true}),undefined);
   assert.equal(confirmedBeat({...target,type:"heal",amount},{}),undefined);
 }
 assert.equal(confirmedBeat({...target,unitId:undefined},{defeat:true}),undefined);
 for(const ev of [{type:"expire",text:"GUARD"},{type:"defeat"},{type:"status",text:"SIGNAL RECOVERED"},{type:"miss"},{type:"critical"}])
   assert.equal(confirmedBeat({...target,...ev},{defeat:true}),undefined);
 console.log(`CONFIRMED_BEAT_V3_PASS: ${Object.keys(SKILLS).length} skill definitions, ${count} effect rows, no fabricated events`);
} finally { await vite.close(); }
