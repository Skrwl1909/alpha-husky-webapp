/** Exact Hub Reward Guide extension; preserve P2-C and all historical provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="2fd0eea92f62629e6b93b6fbf0440529b391726b";
const TREE="1df2fdbffd8d8145d5bcda7c0dcad12fd69a69ba";
const OWN="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_reward_guide_hub_p3b1_provenance.mjs";
const approved={
  "index.html":{status:"M",hash:"65f913da7843233438c5b0a6cef8a977a503d8f7"},
  "css/hub_premium.css":{status:"M",hash:"e8c7ac9517bc322142bed6ba5d0eaf5659f59e9b"},
  "js/player_profile.js":{status:"M",hash:"0059b92622bde72b365f4a245da11c2358e66d23"},
  "js/reward_guide_shell.js":{status:"A",hash:"65b72c6c2a443db0adfbda188d44f1d0c74bed0b"},
  "tools/verify_reward_guide_browser.mjs":{status:"M",hash:"7278e30400d02f3146d6c2824fa5e259337cf621"},
  "docs/REWARD_GUIDE_P3B.md":{status:"M",hash:"7c277141f6f8f0b7e005927bb2ea8e13722ff417"},
  ".github/workflows/reward-guide-p3b.yml":{status:"M",hash:"ddc0e4304e81e10915b0d79110dca8f0c780822b"},
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function hubGuideBlock(hash){return `
/* REWARD_GUIDE_HUB_P3B1_START */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyRewardGuideHub}=await import('./verify_reward_guide_hub_p3b1_provenance.mjs');
 verifyRewardGuideHub(expected);process.exit(0);
}
/* REWARD_GUIDE_HUB_P3B1_END */
`;}
export function verifyRewardGuideHub(expectedHelper){
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected=[...Object.entries(approved).map(([p,x])=>x.status+"\t"+p),"A\t"+HELPER,"M\t"+OWN].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").filter(Boolean).sort(),expected,"unreviewed P3-B.1 extension");
 for(const [p,x] of Object.entries({...approved,[HELPER]:{hash:expectedHelper}})){
  assert.equal(git("rev-parse","HEAD:"+p),x.hash,p);
  assert.equal(git("hash-object","--path="+p,p),x.hash,p);
 }
 const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');";
 const historical=git("show",BASE+":"+OWN);
 assert.equal(historical.split(anchor).length,2);
 const expectedDispatcher=historical.replace(anchor,anchor+"\n"+hubGuideBlock(expectedHelper));
 assert.equal(git("show","HEAD:"+OWN),expectedDispatcher);
 assert.equal(readFileSync(OWN,"utf8").trim(),expectedDispatcher);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
 const temp=mkdtempSync(join(tmpdir(),"reward-guide-hub-history-")),checkout=join(temp,"accepted");
 try{
  git("worktree","add","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWN],{cwd:checkout,stdio:"inherit"});
 }finally{try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}}
 console.log("PASS exact P3-B.1 Hub Reward Guide extension; unchanged P2-C provenance executed");
}
