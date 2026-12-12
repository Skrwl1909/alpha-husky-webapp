/** Seal the combined Arena invitations and own-ticket delta on shipped Missions. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="56fdb829ae0f7f353f0f1aca5e3eebcd25e11115", TREE="4e65f3ae39e3e8e122f98f9cab115a0742761700";
const HELPER="tools/verify_integrated_competitive_release_provenance.mjs", OWNER="tools/verify_tactical_premium_integration.mjs";
const ANCHOR="/* tools/verify_mission_field_provenance.mjs */";
const pins={
 ".github/workflows/campaign-ladder-p1.yml": [
  "M",
  "3081218df17ded303a1d825ae92558fb0631e518"
 ],
 "index.html": [
  "M",
  "3c9a128baa0b7de62e2c73904af87346b7488883"
 ],
 "js/arena.js": [
  "M",
  "b9e9397c27e9b3a25d5924eda920358d26a96ff9"
 ],
 "js/boot_loaders.js": [
  "M",
  "775f39f02bf0491b63c73a42be619699c295a972"
 ],
 "js/home_nav.js": [
  "M",
  "f4484d20b326e7dc8c0b9518c5b9a1252d912336"
 ],
 "js/mypets.js": [
  "M",
  "0771b78d95387bde63084d15619fb7674e529ab2"
 ],
 "js/pack_signal.js": [
  "M",
  "1027896e282011159aaa65216788f112d62ca868"
 ],
 "tools/verify_arena_engagement_browser.mjs": [
  "A",
  "2fb95903fa4910faf0d39227764d3660890a578d"
 ],
 "tools/verify_pack_signal_browser.mjs": [
  "M",
  "32daa369a177189a2895847f0307ae76d75d1d47"
 ],
 "tools/verify_pet_arena_browser.mjs": [
  "M",
  "a728bcb951c19ab310475ea9bfddc2d91993d9c6"
 ],
 "tools/verify_pet_progression_browser.mjs": [
  "M",
  "9116265c85a524e8029773520a9dc6daa4965495"
 ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:16*1024*1024}).trim();
export function block(hash) { return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyIntegratedCompetitiveRelease}=await import('./${HELPER.slice(6)}');
 verifyIntegratedCompetitiveRelease(expected);process.exit(0);
}
`;}
export function verifyIntegratedCompetitiveScope(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected={...pins,[HELPER]:["A",expectedHelper]};
 const names=[...Object.entries(expected).map(([p,[status]])=>status+"	"+p),"M	"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),names);
 for(const [path,[,hash]] of Object.entries(expected)) {
  assert.equal(git("rev-parse","HEAD:"+path),hash,path);
  assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 // Never overwrite any shipped mission, Arena style, or the core combat bundle.
 for (const path of ["css/pet_arena.css","js/tactical_ops.js","js/missions.js","js/old_guard_encounter.js","js/mission_field_scenes.js","tools/verify_mission_field_provenance.mjs"]) {
  assert.equal(git("rev-parse","HEAD:"+path),git("rev-parse",BASE+":"+path),path);
 }
 const prior=git("show",BASE+":"+OWNER);
 assert.equal(prior.split(ANCHOR).length,2);
 const dispatch=prior.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json","world-map-v3",
  "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
}
export function verifyIntegratedCompetitiveRelease(expectedHelper) {
 verifyIntegratedCompetitiveScope(expectedHelper);
 const folder=mkdtempSync(join(tmpdir(),"competitive-integrated-history-")), checkout=join(folder,"base");
 try {
  git("worktree","add","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
  try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS exact combined Arena engagement and own-ticket scope, unchanged shipped Missions and Discovery provenance");
}
