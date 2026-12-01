/** Exact Oracle Prestige extension; preserve P2-C and all historical provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="da6ff637aba88465a5884ccd9dd8a73e540728fd";
const TREE="fd248549c484f7259480fb5ff31d98fe80baf43b";
const OWN="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_reward_expansion_p3c2_provenance.mjs";
const approved={
  "index.html": {
    "status": "M",
    "hash": "9b92b7746c6a695cacecc01ff1a43f17db8e8ea0"
  },
  "js/fortress.js": {
    "status": "M",
    "hash": "b3a648180e78f5871379f16b070fa192fb0da060"
  },
  "js/forge.js": {
    "status": "M",
    "hash": "caca87539666f0e7b16866422c17b2671726522a"
  },
  "js/boot_loaders.js": {
    "status": "M",
    "hash": "7c5a78ad993e64a95025357227755a0b4b462e7a"
  },
  "js/reward_guide_v1.js": {
    "status": "M",
    "hash": "1274cbce30099fb5cfc86061aca6b7b094a27f72"
  },
  "js/reward_guide_shell.js": {
    "status": "M",
    "hash": "a789b6984316b1f7fe48a1be9c313dfd8eed0142"
  },
  "js/prestige_expansion_v1.js": {
    "status": "A",
    "hash": "ab9de90af0443910a15e63be25ed51d545651e68"
  },
  "css/prestige_expansion_v1.css": {
    "status": "A",
    "hash": "501d1f2ecfb0dee99a792d5c28ce90e41efd4470"
  },
  "tools/verify_prestige_expansion_p3c2.mjs": {
    "status": "A",
    "hash": "860d95732dae49194a3e2c48d7b6a2fde7693e8e"
  },
  "tools/verify_prestige_expansion_browser.mjs": {
    "status": "A",
    "hash": "3220d2b608ed26ceedb25c8505baf062d6437e19"
  },
  ".github/workflows/prestige-p3c2.yml": {
    "status": "A",
    "hash": "cf9afa4c095470254bf1f5afe0263698d5f072da"
  },
  "docs/P3C2_REWARD_EXPANSION.md": {
    "status": "A",
    "hash": "8fd2ca85a8b178b05cdf83bc8357cf1429f685bd"
  }
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function rewardExpansionBlock(hash){return `
/* REWARD_EXPANSION_P3C2_START */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyRewardExpansion}=await import('./verify_reward_expansion_p3c2_provenance.mjs');
 verifyRewardExpansion(expected);process.exit(0);
}
/* REWARD_EXPANSION_P3C2_END */
`;}
export function verifyRewardExpansion(expectedHelper){
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected=[...Object.entries(approved).map(([p,x])=>x.status+"\t"+p),"A\t"+HELPER,"M\t"+OWN].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").filter(Boolean).sort(),expected,"unreviewed P3-C.2 extension");
 for(const [p,x] of Object.entries({...approved,[HELPER]:{hash:expectedHelper}})){
  assert.equal(git("rev-parse","HEAD:"+p),x.hash,p);
  assert.equal(git("hash-object","--path="+p,p),x.hash,p);
 }
 const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');";
 const historical=git("show",BASE+":"+OWN);
 assert.equal(historical.split(anchor).length,2);
 const expectedDispatcher=historical.replace(anchor,anchor+"\n"+rewardExpansionBlock(expectedHelper));
 assert.equal(git("show","HEAD:"+OWN),expectedDispatcher);
 assert.equal(readFileSync(OWN,"utf8").trim(),expectedDispatcher);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
 const temp=mkdtempSync(join(tmpdir(),"reward-expansion-history-")),checkout=join(temp,"accepted");
 try{
  git("worktree","add","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWN],{cwd:checkout,stdio:"inherit"});
 }finally{try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}}
 console.log("PASS exact P3-C.2 Reward Expansion extension; unchanged P3-C.1 provenance executed");
}
