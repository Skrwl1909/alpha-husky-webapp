/** Pin this release overlay and rerun the unchanged accepted history from its pinned base. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="217ac00b64479dda785a0798784b238a7efb1938", TREE="5193e4c7f2a60046e4240218a4c531e9ce108a8c";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_pet_progression_provenance.mjs";
const ANCHOR="/* tools/verify_reward_experience_provenance.mjs */";
const approved={
  "images/pet_progression/v1/rustfang.webp": ["A", "1064431ddb5e412a920a281aa5e82f760d4142d1"],
  "images/pet_progression/v1/icywolf_alpha.webp": ["A", "09537606f42731b1b55fef8cafa64d4824efd164"],
  "images/pet_progression/v1/defaultpup.webp": ["A", "757d788fe329d4698b9a8258e7fd9d7741c8a96e"],
  "images/pet_progression/v1/default_alpha.webp": ["A", "18c085ab91bd1dcd9255d84a38ac1a14c5c6bd9c"],
  ".github/workflows/pet-progression-evolution.yml": [
    "A",
    "6c7289efcef76676b029f104b8a477ae2a6e3cee"
  ],
  "docs/PET_PROGRESSION_AUTHORITY_V1.md": [
    "A",
    "e7617388be0bf722675bced4a9fb92386a594776"
  ],
  "index.html": [
    "M",
    "c75b456b9331fe9c6db427b0e798d431d1851ba7"
  ],
  "js/adopt.js": [
    "M",
    "e2cb78249c42901525b69f45b6d1eb8193c1bc2c"
  ],
  "js/boot_loaders.js": [
    "M",
    "13273bb233ad4297dd0fa97e9a3acfd8302619d8"
  ],
  "js/mypets.js": [
    "M",
    "ff72089d35ea9a57d9157033c6c6103011c6cea3"
  ],
  "tools/verify_pet_progression_browser.mjs": [
    "A",
    "67209b26b0f3a0ba244939e2786b1a0c456548ab"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyPetProgression}=await import('./${HELPER.slice(6)}');
 verifyPetProgression(expected);process.exit(0);
}
`;}
export function verifyPetProgression(expectedHelper) {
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
 const folder=mkdtempSync(join(tmpdir(),"pet-progression-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Pet Progression & Evolution V1 overlay and unchanged release history");
}
