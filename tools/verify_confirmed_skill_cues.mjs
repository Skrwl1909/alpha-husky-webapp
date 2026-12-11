/** Confirmed effect semantics from unchanged local-worker responses; not a live account. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {createServer} from "vite";
const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false},appType:"custom"});
const load=name=>JSON.parse(readFileSync(new URL(`./fixtures/combat-presentation/${name}.json`,import.meta.url)));
try {
 const {confirmedSkillCue}=await vite.ssrLoadModule("/tactical-ops-src/ui/confirmedSkillCue.ts");
 const {spriteEvents}=await vite.ssrLoadModule("/tactical-ops-src/ui/combatFxAtlas.ts");
 const pos={c:7,r:5};
 const courier=load("dead-relay-courier"),air=load("dead-air-staged");
 const check=(tape,path,step,id,expected)=>{
  const history=tape.steps[step].response[path];
  const frame=history.frames[0];
  assert.equal(frame.skillId,id);
  const actorId=frame.events.find(e=>e.type==="cooldown").unitId;
  const before=tape.steps[step-1].response[path].battle.units.find(u=>u.id===actorId);
  const list=spriteEvents(before,id,frame.events,100,frame.interrupted);
  const found=list.find(e=>e.confirmedCue)?.confirmedCue;
  assert.deepEqual(found.targets,expected);
  return {...found,actor:before};
 };
 const rend=check(courier,"recover",4,"alpha-rend",[{id:"h2",mark:"bleed"}]);
 assert.equal(rend.area,undefined);
 const pack=check(courier,"recover",14,"u03-pack",[{id:"alpha",mark:"ward"},{id:"ally-03",mark:"ward"}]);
 const howl=check(courier,"recover",16,"alpha-howl",["alpha","ally-02","ally-03"].map(id=>({id,mark:"rally"})));
 for(const h of [howl,pack]) {
  assert(h.area,"bound Ops skill must have a footprint");
  for(const a of [h.area.min,h.area.max])assert(a.c>=-.5&&a.c<=9.5&&a.r>=-.5&&a.r<=6.5);
 }
 const pressure=check(air,"combat",6,"u02-suppress",[{id:"dead-air-staged-h1",mark:"control"}]);
 assert.equal(pressure.area,undefined);
 const status=(unitId,text)=>({type:"status",unitId,text});
 const hit=(unitId,amount)=>({type:"damage",unitId,amount});
 assert.deepEqual(confirmedSkillCue("alpha-reach-rend",pos,[hit("a",7),status("b","BLEED")]).targets,[{id:"a",mark:"cut"}]);
 assert.deepEqual(confirmedSkillCue("u03-pack-warden",pos,[status("a","GUARD"),{type:"heal",unitId:"b",amount:0}]).targets,[{id:"a",mark:"guard"}]);
 assert.deepEqual(confirmedSkillCue("u02-pressure-disruptor",pos,[status("a","ATK DOWN")],true).targets,[{id:"a",mark:"interrupt"}]);
 assert.equal(confirmedSkillCue("u02-suppress",pos,[hit("a",3)],false),undefined);
 assert.equal(confirmedSkillCue("alpha-howl",pos,[{type:"expire",unitId:"a",text:"SPD UP"}]),undefined);
 assert.equal(confirmedSkillCue("u03-pack",pos,[{type:"heal",unitId:"a",amount:0}]),undefined);
 assert.equal(confirmedSkillCue("unrecognized",pos,[hit("a",1)]),undefined);
 const arena=JSON.parse(gunzipSync(readFileSync(new URL("./fixtures/tactical-arena-v1-browser.json.gz",import.meta.url))));
 const rows=arena.flatMap(x=>x.result.match?.log??[]);
 const observed=new Set();
 for(const row of rows){if(!row.skillId)continue;const cue=confirmedSkillCue(row.skillId,pos,row.events);if(cue){assert.equal(cue.area,undefined);observed.add(cue.kind);}}
 assert.deepEqual([...observed].sort(),["howl","rend","suppression"]);
 console.log("PASS: all four Ops cues from worker tapes; signed Arena rows cover Howl/Rend/Pressure. Arena Pack receipt absent; variant contract passes independently.");
} finally {await vite.close();}
