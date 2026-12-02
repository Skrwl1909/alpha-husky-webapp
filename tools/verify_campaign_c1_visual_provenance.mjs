/** Campaign Visual Identity V1: exact display delta, then unchanged C1 history. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="6bfa71a9056433ee907ec9eabe67671a533ca663";
const TREE="11eba977f351bf5ecff227aa885fe1584c5bfd45";
const OWN="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_campaign_c1_visual_provenance.mjs";
const ANCHOR="/* CAMPAIGN_C1_QA_START */";
const approved={
  "docs/CAMPAIGN_VISUAL_IDENTITY_V1.md": {
    "status": "A",
    "hash": "97b9242971f24d8dcdb5f314171a9958c042c727"
  },
  "images/tactical_ops/presentation/campaign/op03/op03-c01-cold-approach.webp": {
    "status": "A",
    "hash": "b19e40dde1f3937234b9436de74800cc49e662f0"
  },
  "images/tactical_ops/presentation/campaign/op03/op03-c01-defeat.webp": {
    "status": "A",
    "hash": "2f253b791a8fa306f76c56b33750d5ac1716c6ef"
  },
  "images/tactical_ops/presentation/campaign/op03/op03-c01-victory.webp": {
    "status": "A",
    "hash": "926fcbfab629480f08bdeeae0fe4389ef89f83a1"
  },
  "images/tactical_ops/presentation/campaign/op03/op03-c02-unverified-record.webp": {
    "status": "A",
    "hash": "8d32c10eb6452aad322e11fa620144f27a4231ca"
  },
  "images/tactical_ops/presentation/campaign/op03/op03-c03-direct-approach.webp": {
    "status": "A",
    "hash": "73d280aceb54becadfaa3760a6223bc7f6b4927e"
  },
  "images/tactical_ops/presentation/campaign/op03/op03-c03-staged-approach.webp": {
    "status": "A",
    "hash": "5ac61b25f45ab0aba9e357c39db1115e17497725"
  },
  "images/tactical_ops/presentation/campaign/op03/op03-c04-signed-report.webp": {
    "status": "A",
    "hash": "9b705b90324a0f42ac642b8b36cfe3b83a4779c0"
  },
  "images/tactical_ops/presentation/campaign/op03/op03-silent-route-key-art.webp": {
    "status": "A",
    "hash": "94e920023a607f5bb35cd6fbc7549e65e7f12853"
  },
  "js/boot_loaders.js": {
    "status": "M",
    "hash": "de852444322986a7b32aeb0000a69750edbba331"
  },
  "js/tactical_ops.js": {
    "status": "M",
    "hash": "15244d58be9893ff87c45c0b15d92e0df358f5aa"
  },
  "tactical-ops-src/styles.ts": {
    "status": "M",
    "hash": "d9fbac89f2519284f9becbdaf1058e8fd9533803"
  },
  "tactical-ops-src/ui/CampaignC1.tsx": {
    "status": "M",
    "hash": "75e8cf295842d9017c4ac930d2bf123843701387"
  },
  "tactical-ops-src/ui/campaignC1Visual.css": {
    "status": "A",
    "hash": "1526d48d030a8ed0b03aa26073705d681571ffb8"
  },
  "tactical-ops-src/version.ts": {
    "status": "M",
    "hash": "c317577bedd0b3c336d9a7b163c1f0d8ddf04e55"
  },
  "tools/final_rc_css_profile.mjs": {
    "status": "M",
    "hash": "246fe70c0ed21cc8dbab84a8524c6527af65aac2"
  },
  "tools/verify_campaign_c1_visual_browser.mjs": {
    "status": "A",
    "hash": "fcca6a53edbc192df1a1943c5926302e72769e20"
  }
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function visualBlock(hash){return `/* CAMPAIGN_C1_VISUAL_START */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCampaignC1Visual}=await import('./verify_campaign_c1_visual_provenance.mjs');
 verifyCampaignC1Visual(expected);process.exit(0);
}
/* CAMPAIGN_C1_VISUAL_END */

`;}
export function verifyCampaignC1Visual(expectedHelper){
  assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
  git("merge-base","--is-ancestor",BASE,"HEAD");
  const actual=git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort();
  const expected=[...Object.entries(approved).map(([p,x])=>x.status+"\t"+p),"A\t"+HELPER,"M\t"+OWN].sort();
  assert.deepEqual(actual,expected,"unreviewed Campaign C1 visual delta");
  for(const [p,x] of Object.entries({...approved,[HELPER]:{hash:expectedHelper}})){
    assert.equal(git("rev-parse","HEAD:"+p),x.hash,p);
    assert.equal(git("hash-object","--path="+p,p),x.hash,p);
  }
  const historical=git("show",BASE+":"+OWN);
  assert.equal(historical.split(ANCHOR).length,2);
  const dispatcher=historical.replace(ANCHOR,visualBlock(expectedHelper)+ANCHOR);
  assert.equal(git("show","HEAD:"+OWN),dispatcher);
  assert.equal(readFileSync(OWN,"utf8").trim(),dispatcher);
  git("diff","--exit-code","HEAD","--");
  assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
  const temp=mkdtempSync(join(tmpdir(),"campaign-c1-visual-history-")),checkout=join(temp,"accepted");
  try{
    git("worktree","add","--detach",checkout,BASE);
    execFileSync(process.execPath,[OWN],{cwd:checkout,stdio:"inherit"});
  }finally{try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}}
  console.log("PASS exact Campaign C1 visual delta; unchanged accepted provenance executed");
}
