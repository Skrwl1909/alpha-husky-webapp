/** Check only the verified visual ranking successor; replay sealed #405's provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="59834adc3c29daf5a7099367efafa6a492d01a95", TREE="803c975774ef187f03f9ffaf5ed89bb2f9b5ecae";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_arena_ranking_hall_provenance.mjs";
const ANCHOR="/* tools/verify_early_progression_provenance.mjs */";
const approved={
  "css/pet_arena.css": [
    "M",
    "e380d20dfa3b0e94057f665720d04505636b393a"
  ],
  "css/tactical_arena_v1.css": [
    "M",
    "e6a3e612a875464807c664c1447f236596245be7"
  ],
  "js/arena.js": [
    "M",
    "33b46a29f4f2a7c7af10fb0b17073c0bd2a27139"
  ],
  "js/tactical_ops.js": [
    "M",
    "3559bccb7f93344bc6dd4b9398e55641ef8a7bb1"
  ],
  "js/boot_loaders.js": [
    "M",
    "7a18260b74347e8fe7bdbaac99d6f0421d113c87"
  ],
  "tactical-ops-src/ui/TacticalArena.tsx": [
    "M",
    "bfeb263832aaa192fdebdca6915b886a1f86a927"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "b7bd44ec43d1d48e9cb5d8bb3847605f030ffd2f"
  ],
  "images/arena_ranking/v1/gold.webp": [
    "A",
    "b0233ed9bb8cbb4bbb99bc95b06f025270000c47"
  ],
  "images/arena_ranking/v1/silver.webp": [
    "A",
    "21c19bf554879a41bfa0e5e1489ca13d4b3d975d"
  ],
  "images/arena_ranking/v1/bronze.webp": [
    "A",
    "9f52fb3d4ba60029ca7991279786dac0a746dd1f"
  ],
  "tools/verify_arena_ranking_hall_browser.mjs": [
    "A",
    "0eb542b2b0851d2a269db0e1cf33102206e344f5"
  ],
  "docs/arena-ranking-hall-v1.md": [
    "A",
    "3f8858b9b764edba86971bf22ad044cc547bc4fd"
  ],
  ".github/workflows/arena-ranking-hall-v1.yml": [
    "A",
    "a9848e0aca6519016b4f1ad88e65382001663bc0"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verify}=await import('./${HELPER.slice(6)}');
 verify(expected);process.exit(0);
}
`;}
export function verifyScope(hash){
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const files={...approved,[HELPER]:["A",hash]};
 const expected=[...Object.entries(files).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
 for(const [path,[,blob]] of Object.entries(files)){
  assert.equal(git("rev-parse","HEAD:"+path),blob,path);
  assert.equal(git("hash-object","--path="+path,path),blob,path);
 }
 const prior=git("show",BASE+":"+OWNER);
 assert.equal(prior.split(ANCHOR).length,2);
 const dispatch=prior.replace(ANCHOR,block(hash)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","-z","--","index.html","map.json",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs").length,0,"Untracked release input");
 console.log("PASS exact Hall ranking visual scope");
}
export function verify(hash){
 verifyScope(hash);
 const folder=mkdtempSync(join(tmpdir(),"hall-ranking-history-")), checkout=join(folder,"base");
 try {
  git("worktree","add","--quiet","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 }finally{
  try {git("worktree","remove","--force",checkout);}finally{rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS unchanged sealed #405 release history");
}
