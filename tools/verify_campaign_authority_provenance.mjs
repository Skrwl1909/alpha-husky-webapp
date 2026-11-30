/** Exact campaign extension, preserving merged P3-B and all earlier source evidence. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="5794f7fe79421507138c771a4122501ce9962324";
const TREE="b8a6aef9a3c4eef7d2863ee725be18857f076e4d";
const OWN="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_campaign_authority_provenance.mjs";
const approved={
  "tools/verify_tactical_verified_online_transport.mjs":{status:"M",hash:"0bb80e19baf649a484e28672c382bc3c0d4aa500"},
  "tools/verify_tactical_loadout_browser.mjs":{status:"M",hash:"845a6d603d2af71c0c0c4e88da546a4bbe181e04"},
  "tools/verify_tactical_ops_failure_recording.mjs":{status:"M",hash:"dd5972ed8f66b2959e9a1607f74331a60864345e"},
  "tools/verify_tactical_s3_after_action.mjs":{status:"M",hash:"cdb6a4fc062cbf7df116206f9abf36be830e2c29"},
  "tools/verify_tactical_ops_campaign_discovery.mjs":{status:"M",hash:"6345f47234a77992343591bed7902979e42dde80"},
  "tools/verify_reward_catalog_v1.mjs":{status:"M",hash:"4e3f05731d9e8152a506c94b4b89f46e70984cc2"},
  "tactical-ops-src/combat/campaignAuthority.ts":{status:"A",hash:"f7b726babe08cf8a18daf32fa9b45ecc41e0635e"},
  "tactical-ops-src/host/operationAuthority.ts":{status:"M",hash:"237de826c05324951b324ef2022e2828a0030a3d"},
  "tactical-ops-src/host/foundationProgression.ts":{status:"M",hash:"411e48c70ac235c3f5aa2c910f2fcbfc2ab12890"},
  "tactical-ops-src/store/battleStore.ts":{status:"M",hash:"26f26999640fe1699f0cc31873794fb3c7cb0ec1"},
  "tactical-ops-src/ui/App.tsx":{status:"M",hash:"729fc737deb179490f10b8b02e679d450a93ee1e"},
  "tactical-ops-src/ui/StoryResultView.tsx":{status:"M",hash:"e4c67dab5fa12fc674f415c49ebf953542def29b"},
  "tactical-ops-src/version.ts":{status:"M",hash:"6077bca331df0ae385a6b650ced318c518e573d9"},
  "tools/tactical_campaign_authority_v1.ts":{status:"A",hash:"1216773d4b7d69431453d398c665a9891c2066d5"},
  "tools/build_campaign_authority.mjs":{status:"A",hash:"e936ba7c8f543f1452c9f2dc457e061b8cf52d9c"},
  "tools/verify_campaign_authority_client.mjs":{status:"A",hash:"510a42c2cd23fdcd8efa13197c0b44283bcbd9e1"},
  "tools/fixtures/reward_catalog_v1.json":{status:"M",hash:"d0dd2f994b853c188cbfb41934b84ee66f29c40b"},
  "js/tactical_ops.js":{status:"M",hash:"25fe12763b99426964d6b1950fd4f0eb90f5428f"},
  "js/boot_loaders.js":{status:"M",hash:"11d65a904540b94891001f5fc5c0ca54d9a00335"},
  ".github/workflows/campaign-authority-p2c.yml":{status:"A",hash:"8a5ccbcb007255e6562036f0a0010d5761b132f1"},
  "docs/CAMPAIGN_AUTHORITY_P2C.md":{status:"A",hash:"9db3031021b16e44aa24b0ae513bb541619d857b"},
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function campaignBlock(hash){return `
/* CAMPAIGN_AUTHORITY_P2C_START */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCampaignAuthority}=await import('./verify_campaign_authority_provenance.mjs');
 verifyCampaignAuthority(expected);process.exit(0);
}
/* CAMPAIGN_AUTHORITY_P2C_END */
`;}
export function verifyCampaignAuthority(expectedHelper){
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected=[...Object.entries(approved).map(([p,x])=>x.status+"\t"+p),"A\t"+HELPER,"M\t"+OWN].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").filter(Boolean).sort(),expected,"unreviewed P2-C extension");
 for(const [p,x] of Object.entries({...approved,[HELPER]:{hash:expectedHelper}})){
  assert.equal(git("rev-parse","HEAD:"+p),x.hash,p);
  assert.equal(git("hash-object","--path="+p,p),x.hash,p);
 }
 const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');";
 const historical=git("show",BASE+":"+OWN);
 assert.equal(historical.split(anchor).length,2);
 const expectedDispatcher=historical.replace(anchor,anchor+"\n"+campaignBlock(expectedHelper));
 assert.equal(git("show","HEAD:"+OWN),expectedDispatcher);
 assert.equal(readFileSync(OWN,"utf8").trim(),expectedDispatcher);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
 const temp=mkdtempSync(join(tmpdir(),"campaign-history-")),checkout=join(temp,"accepted");
 try{
  git("worktree","add","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWN],{cwd:checkout,stdio:"inherit"});
 }finally{try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}}
 console.log("PASS exact P2-C extension; unchanged P3-B provenance executed");
}
