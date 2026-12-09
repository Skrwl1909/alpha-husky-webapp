/** Pin tactical_arena_prototype and replay unchanged release provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="9bdf5872f3a55876a21218ccf3619a6114ecf80c", TREE="f243f6eb185ddcbf7efc5e474b75aa1a075677cf";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_arena_prototype_provenance.mjs";
const ANCHOR="/* tools/verify_companion_duel_stage_provenance.mjs */";
const approved={
  ".github/workflows/tactical-arena-prototype-v1.yml": [
    "A",
    "8a71d1eca9ef0992c102a047430dd10556c99eb0"
  ],
  ".vercelignore": [
    "A",
    "2f69bd61233c8853df98ee2f98d1a3ebe320d43d"
  ],
  "tools/tactical-arena-prototype/ARENA_ENGINE_QA.md": [
    "A",
    "f7f5c9c2697bea74070c0ecacb909781ef184e98"
  ],
  "tools/tactical-arena-prototype/engine.ts": [
    "A",
    "b342da7e3dcbbd095c465b882cf2fe2558b44c27"
  ],
  "tools/tactical-arena-prototype/mobile/README.md": [
    "A",
    "1f61ba077c96151a4b8c87474881e01196e172cf"
  ],
  "tools/tactical-arena-prototype/mobile/arena.css": [
    "A",
    "0ce715c11100ca9e4ba9557d154bacdbc50253e7"
  ],
  "tools/tactical-arena-prototype/mobile/arena.mjs": [
    "A",
    "f00f7cd94a4a6e43321c4e82341329afa5280f34"
  ],
  "tools/tactical-arena-prototype/mobile/index.html": [
    "A",
    "340fc1fedc575acaeea0007dd43b309e194292db"
  ],
  "tools/tactical-arena-prototype/mobile/serve.mjs": [
    "A",
    "cbb4c806cb497dc6b526ce82c88f83f7320cee4c"
  ],
  "tools/tactical-arena-prototype/mobile/verify-mobile.mjs": [
    "A",
    "8486bfca63d0c75896c01679a821d7b829f70401"
  ],
  "tools/tactical-arena-prototype/package.mjs": [
    "A",
    "f4a0744559ca12f0f9e4d529d3105288135ac092"
  ],
  "tools/tactical-arena-prototype/verify-engine.mjs": [
    "A",
    "9f18cacfe2e9b8b0e054691068b3c39b85c666c0"
  ],
  "tools/tactical-arena-prototype/verify-package.mjs": [
    "A",
    "217bed67f7ec27170c9acc50a6c5aa9c43e0f4d4"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyTacticalArenaPrototype}=await import('./${HELPER.slice(6)}');
 verifyTacticalArenaPrototype(expected);process.exit(0);
}
`;}
export function verifyTacticalArenaPrototype(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const files={...approved,[HELPER]:["A",expectedHelper]};
 const expected=[...Object.entries(files).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
 for(const [path,[,hash]] of Object.entries(files)){
   assert.equal(git("rev-parse","HEAD:"+path),hash,path);
   assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 const earlier=git("show",BASE+":"+OWNER);
 assert.equal(earlier.split(ANCHOR).length,2);
 const dispatch=earlier.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
 const folder=mkdtempSync(join(tmpdir(),"tactical_arena_prototype-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS tactical_arena_prototype scope and unchanged release history");
}
