/** Exact C1 QA release delta; execute the entire previous provenance chain unchanged. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="0990b9e793f9b92530e6d99ff7dda615eec6deb8";
const TREE="4f2ef3ae3a511e27f843f9ee01c7fc40c7d235a5";
const OWN="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_campaign_c1_qa_provenance.mjs";
const approved={
  "js/boot_loaders.js": {
    "status": "M",
    "hash": "a4d7b20eb4f89c25cffeb8c1fdb7bc41d222aa74"
  },
  "js/tactical_ops.js": {
    "status": "M",
    "hash": "dfe9fd5c8fb1bb37522dfc202f2a2fbd063edd4d"
  },
  "tactical-ops-src/combat/coldApproachAuthority.ts": {
    "status": "A",
    "hash": "6574aebc6654982ad18c67016b13b7e1ba3297e8"
  },
  "tactical-ops-src/host/bootstrap.ts": {
    "status": "M",
    "hash": "141ad801f7904c495b113bb79693563afdbfc206"
  },
  "tactical-ops-src/host/campaignC1.ts": {
    "status": "A",
    "hash": "8be2b995df28a1c3448349caa625c91735b9789d"
  },
  "tactical-ops-src/host/foundationProgression.ts": {
    "status": "M",
    "hash": "70580b0f82633e8c2f4c9c08a22f925c409b73bd"
  },
  "tactical-ops-src/store/battleStore.ts": {
    "status": "M",
    "hash": "805f509f1958cf2bd6980117eca500804d7878fa"
  },
  "tactical-ops-src/ui/App.tsx": {
    "status": "M",
    "hash": "00f239cc87394260a8b79173ac704753877e7eb6"
  },
  "tactical-ops-src/ui/Battle.tsx": {
    "status": "M",
    "hash": "bb621cdb8c402fe9fab23c3f586ea8a38f78c512"
  },
  "tactical-ops-src/ui/CampaignC1.tsx": {
    "status": "A",
    "hash": "9c4e4541be8d3e1894687e6792148398226f227a"
  },
  "tactical-ops-src/version.ts": {
    "status": "M",
    "hash": "71227d3142477743816df8cca3c84ed514c2bb8e"
  },
  "tools/campaign_c1_cold_worker.ts": {
    "status": "A",
    "hash": "841ab18a7f956ec30b38f40ec93712e8b9d2d218"
  },
  "tools/verify_tactical_ops_failure_recording.mjs": {
    "status": "M",
    "hash": "8874b30b4de97e5e68c1e2853f83aea3db7c6c5b"
  },
  "docs/CAMPAIGN_C1_QA_RC1.md": {
    "status": "A",
    "hash": "d2734714fee7e6e497e9300f9facd56cc6e0b9d5"
  }
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function c1Block(hash){return `
/* CAMPAIGN_C1_QA_START */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCampaignC1}=await import('./verify_campaign_c1_qa_provenance.mjs');
 verifyCampaignC1(expected);process.exit(0);
}
/* CAMPAIGN_C1_QA_END */
`;}
export function verifyCampaignC1(expectedHelper){
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected=[...Object.entries(approved).map(([p,x])=>x.status+"\t"+p),"A\t"+HELPER,"M\t"+OWN].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").filter(Boolean).sort(),expected,"unreviewed Campaign C1 QA extension");
 for(const [p,x] of Object.entries({...approved,[HELPER]:{hash:expectedHelper}})){
  assert.equal(git("rev-parse","HEAD:"+p),x.hash,p);
  assert.equal(git("hash-object","--path="+p,p),x.hash,p);
 }
 const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');";
 const historical=git("show",BASE+":"+OWN);
 assert.equal(historical.split(anchor).length,2);
 const expectedDispatcher=historical.replace(anchor,anchor+"\n"+c1Block(expectedHelper));
 assert.equal(git("show","HEAD:"+OWN),expectedDispatcher);
 assert.equal(readFileSync(OWN,"utf8").trim(),expectedDispatcher);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
 const temp=mkdtempSync(join(tmpdir(),"campaign-c1-history-")),checkout=join(temp,"accepted");
 try{
  git("worktree","add","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWN],{cwd:checkout,stdio:"inherit"});
 }finally{try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}}
 console.log("PASS exact Campaign C1 QA extension; unchanged P3-C.2 provenance executed");
}
