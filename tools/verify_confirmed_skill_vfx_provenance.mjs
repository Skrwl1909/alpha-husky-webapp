/** Validate the exact VFX successor and replay unchanged #412 provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="10fc4972cefa3c56a855d1b1ea6a6db910e610c7", TREE="fd5e312ed757ea07bf698b73508589a844dc5c69";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_confirmed_skill_vfx_provenance.mjs";
const ANCHOR="/* tools/verify_world_map_expanded_frontier_provenance.mjs */";
const approved={
  "js/boot_loaders.js": [
    "M",
    "1b1a9e705fb0ef68461b4f1c1c2947de27f91f6d"
  ],
  "js/tactical_ops.js": [
    "M",
    "647bd145f1ffe41f25a16f5101770c02d7932c5f"
  ],
  "tactical-ops-src/styles.ts": [
    "M",
    "4fb3e5fbea59a17e679de8346b4b6f928d7bad11"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "4c0286ebdad790a3ca3180a0fbd7cca8ab77b737"
  ],
  "tactical-ops-src/ui/ConfirmedSkillFx.tsx": [
    "A",
    "c3cf071723ba39c4394613dbd72e3e462546dfe2"
  ],
  "tactical-ops-src/ui/TacticalArena.tsx": [
    "M",
    "a54e4082e41023192e10daf38d7f9f48271d2985"
  ],
  "tactical-ops-src/ui/combatFxAtlas.ts": [
    "M",
    "1545c252b0fe67916a3b61c04a227af0ad4c1b9a"
  ],
  "tactical-ops-src/ui/confirmedSkillCue.ts": [
    "A",
    "9ae9f16388b9862280d76c2d32ed431f5a471a07"
  ],
  "tactical-ops-src/ui/confirmedSkillFx.css": [
    "A",
    "8b30a8f5171f3d94857128a478858486620408d2"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "9cdf892abb05eb946100191bf40d4377d5b41f49"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "4e98bf51d272dceb76035075bd809c865abbd3eb"
  ],
  "tools/verify_confirmed_skill_cues.mjs": [
    "A",
    "31210d762ae6785959e65b373d1c6033704b8970"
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
 console.log("PASS exact confirmed skill VFX scope");
}
export function verify(hash){
 verifyScope(hash);
 const folder=mkdtempSync(join(tmpdir(),"skill-vfx-history-")), checkout=join(folder,"base");
 try {
  git("worktree","add","--quiet","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 }finally{
  try {git("worktree","remove","--force",checkout);}finally{rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS unchanged sealed #412 release history");
}
