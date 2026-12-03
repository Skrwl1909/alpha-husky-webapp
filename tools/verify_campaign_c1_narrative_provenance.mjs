/** OP03 Campaign Narrative & Cinematics V1: exact presentation delta and unchanged C1 history. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="f72120c25e8ae36c8eea61f9daca3a57164473d3";
const TREE="4a7b8c4b63bc1beaa39098bfd5f6baa1b262c2b3";
const OWN="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_campaign_c1_narrative_provenance.mjs";
const ANCHOR="/* CAMPAIGN_C1_VISUAL_START */";
const approved={
  "docs/OP03_NARRATIVE_CINEMATICS_V1.md": {
    "status": "A",
    "hash": "428accbc43fd168b8cb3f1950df561ea647bb1be"
  },
  "images/tactical_ops/presentation/campaign/op03/cinematics/01_Cold_Approach.mp4": {
    "status": "A",
    "hash": "6c3976ef3b5ecd8321c1e1b17af459d4f45e1a3d"
  },
  "images/tactical_ops/presentation/campaign/op03/cinematics/02_Unverified_Record.mp4": {
    "status": "A",
    "hash": "a3edc4481f50aac90008e5e0b55301f7a3dd7068"
  },
  "js/boot_loaders.js": {
    "status": "M",
    "hash": "b796dfba67e133f5fa1ca42e630a9f15a06b1913"
  },
  "js/tactical_ops.js": {
    "status": "M",
    "hash": "e18028bd79325059844996379e14ddfa223571b0"
  },
  "tactical-ops-src/data/op03Narrative.ts": {
    "status": "A",
    "hash": "15ec15c3ccf9e4127edd3a5fc4ad0078b1af0fe1"
  },
  "tactical-ops-src/host/bootstrap.ts": {
    "status": "M",
    "hash": "a91f7a02856dd3fc5bc5757689fd573e766759d5"
  },
  "tactical-ops-src/store/battleStore.ts": {
    "status": "M",
    "hash": "ee5b2249fefa40ca3169be291ca97ac888c9a73a"
  },
  "tactical-ops-src/styles.ts": {
    "status": "M",
    "hash": "877da047dfebcdd463885ee07f8c053878343573"
  },
  "tactical-ops-src/ui/App.tsx": {
    "status": "M",
    "hash": "ce859a5077b0e93129b2aaf0bc08ab958299543a"
  },
  "tactical-ops-src/ui/CampaignC1.tsx": {
    "status": "M",
    "hash": "58701533fb7870ced6667b9d3a8c7effc886a586"
  },
  "tactical-ops-src/ui/OP03Cinematic.tsx": {
    "status": "A",
    "hash": "1898a7a1772d35e75b189c136380879a01af5fc5"
  },
  "tactical-ops-src/ui/op03Cinematic.css": {
    "status": "A",
    "hash": "c2b23d1760975a448cce20d22c704a04802df140"
  },
  "tactical-ops-src/version.ts": {
    "status": "M",
    "hash": "cd9bde860ac2447f90f9f15865b3ff82f2a53c98"
  },
  "tools/final_rc_css_profile.mjs": {
    "status": "M",
    "hash": "f0a00d7aa907289d4dc693be2fd648a6cedf30f4"
  },
  "tools/verify_campaign_c1_visual_browser.mjs": {
    "status": "M",
    "hash": "da0185ac8e3ccc47338d29c86c17584644cf0d4a"
  }
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function narrativeBlock(hash){return `/* CAMPAIGN_C1_NARRATIVE_START */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCampaignC1Narrative}=await import('./verify_campaign_c1_narrative_provenance.mjs');
 verifyCampaignC1Narrative(expected);process.exit(0);
}
/* CAMPAIGN_C1_NARRATIVE_END */

`;}
export function verifyCampaignC1Narrative(expectedHelper){
  assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
  git("merge-base","--is-ancestor",BASE,"HEAD");
  const actual=git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort();
  const expected=[...Object.entries(approved).map(([p,x])=>x.status+"\t"+p),"A\t"+HELPER,"M\t"+OWN].sort();
  assert.deepEqual(actual,expected,"unreviewed Campaign C1 narrative delta");
  for(const [p,x] of Object.entries({...approved,[HELPER]:{hash:expectedHelper}})){
    assert.equal(git("rev-parse","HEAD:"+p),x.hash,p);
    assert.equal(git("hash-object","--path="+p,p),x.hash,p);
  }
  const historical=git("show",BASE+":"+OWN);
  assert.equal(historical.split(ANCHOR).length,2);
  const dispatcher=historical.replace(ANCHOR,narrativeBlock(expectedHelper)+ANCHOR);
  assert.equal(git("show","HEAD:"+OWN),dispatcher);
  assert.equal(readFileSync(OWN,"utf8").trim(),dispatcher);
  git("diff","--exit-code","HEAD","--");
  assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
  const temp=mkdtempSync(join(tmpdir(),"campaign-c1-narrative-history-")),checkout=join(temp,"accepted");
  try{
    git("worktree","add","--detach",checkout,BASE);
    execFileSync(process.execPath,[OWN],{cwd:checkout,stdio:"inherit"});
  }finally{try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}}
  console.log("PASS exact Campaign C1 narrative delta; unchanged visual and historical provenance executed");
}
