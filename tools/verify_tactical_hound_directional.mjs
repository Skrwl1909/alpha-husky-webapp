#!/usr/bin/env node
/** HOUND V1 art is purely representational. Validate the real image bytes and
 * the actual TypeScript mapping without writing a player/account/mission. */
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {stripTypeScriptTypes} from "node:module";
const root=resolve(import.meta.dirname,"..");
const archetypes=["bulwark","marksman","disruptor","skirmisher","courier"];
const facings=["front","back","left","right"];
const artRoot=resolve(root,"images/tactical_ops/hounds");
const ts=readFileSync(resolve(root,"tactical-ops-src/ui/houndDirectional.ts"),"utf8")
  .replace(/^import type .*;\r?\n/gm,"");
const js=stripTypeScriptTypes(ts);
const mod=await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
assert.equal(mod.HOUND_VISUAL_ARCHETYPES.length,5);
for(const name of archetypes){
  const unit={team:"enemy",role:"hostile",archetype:name.toUpperCase()};
  for(const facing of facings){
    const file=`hound_${name}_${facing}.webp`;
    const path=resolve(artRoot,file);
    const data=readFileSync(path);
    assert.ok(data.length>10000,`Missing HOUND asset ${file}`);
    assert.equal(data.toString("ascii",0,4),"RIFF");
    assert.equal(data.toString("ascii",8,12),"WEBP");
    const original="/images/tactical_ops/hounds/"+file;
    assert.equal(mod.houndView(unit,facing),original);
    assert.equal(mod.houndView(unit,facing,false),original,"baseline A keeps its original facing");
    const corrected=name==="disruptor" && facing==="left" ? "right"
      : name==="disruptor" && facing==="right" ? "left" : facing;
    assert.equal(mod.houndView(unit,facing,true),`/images/tactical_ops/hounds/hound_${name}_${corrected}.webp`,
      "B corrects only Disruptor's two mislabeled lateral files");
  }
}
for(const unit of [
 {team:"ally",role:"hostile",archetype:"BULWARK"},
 {team:"enemy",role:"leader",archetype:"COMMANDER"},
 {team:"enemy",role:"hostile",archetype:undefined},
]){
 for(const mode of [false,true]){
  assert.equal(mod.houndView(unit,"front",mode),null,"legacy/leader/ally must retain original sprite");
 }
}
const battle=readFileSync(resolve(root,"tactical-ops-src/ui/Battle.tsx"),"utf8");
const styles=readFileSync(resolve(root,"tactical-ops-src/styles.ts"),"utf8");
assert.match(battle,/const directionalHound = !!houndView\(unit, "front"\)/);
assert.match(battle,/!artFailed && directionalHound \? houndView\(unit, facing, unifiedHound\)!\s*:\s*attacking && unit.attackSprite \? unit.attackSprite : unit.sprite/);
// Motion V1 calculates the same confirmed attack facing once, then reuses it
// for the authored action pose and the original directional fallback.
assert.match(battle,/const facing=facingToward\(enemyScene\.from,enemyScene\.to,"front"\)/);
assert.match(battle,/houndAttackPose\(actor,enemyScene\.style,facing\)/);
assert.match(battle,/const newHound = unifiedHound && !!actor && !!houndView\(actor,facing\)/);
assert.match(battle,/src=\{actor\.archetype === "SKIRMISHER" \|\| newHound \? houndView\(actor,facing,newHound\) \|\| actor\.sprite : pose \|\| houndView\(actor,facing,newHound\) \|\| actor\.attackSprite \|\| actor\.sprite\}/);
assert.match(battle,/fallback=\{houndView\(actor,facing,newHound\) \|\| actor\.attackSprite \|\| actor\.sprite\}/);
assert.match(battle,/houndView\(performer,facingToward\(effect\.from,receiver,"front"\)\)/);
assert.match(styles,/HOUND_DIRECTIONAL_CSS/);
const css=readFileSync(resolve(root,"tactical-ops-src/ui/houndDirectional.css"),"utf8");
assert(!/pointer-events:\s*auto/.test(css));
console.log("PASS 20 authored HOUND WebPs, five archetypes, four facings, commander/legacy fallback and integrated battle art");
