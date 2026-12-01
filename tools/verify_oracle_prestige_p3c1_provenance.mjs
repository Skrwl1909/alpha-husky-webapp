/** Exact Oracle Prestige extension; preserve P2-C and all historical provenance. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="59ff200204471f33f2e60b3aa2df7722e88ec9e3";
const TREE="0f1a0dd2409c4a93b962cacaf778b659f6da9d1c";
const OWN="tools/verify_tactical_premium_integration.mjs";
const HELPER="tools/verify_oracle_prestige_p3c1_provenance.mjs";
const approved={
  "tactical-ops-src/host/foundationProgression.ts":{status:"M",hash:"95c2a1b8608f7e9f69c212c3e37c5a07a29186c0"},
  "tactical-ops-src/ui/TacticalLootHonors.tsx":{status:"M",hash:"431cf1880691d9f73d6d4bcd2cdafab6cd2502b3"},
  "tactical-ops-src/ui/App.tsx":{status:"M",hash:"5dd68a0949ea4202cbb8ca0913b93220f51d7033"},
  "tactical-ops-src/version.ts":{status:"M",hash:"72866dd88a994b7961b1a0eea39bd5883166c26a"},
  "js/tactical_ops.js":{status:"M",hash:"687db1c098bac6f0bf0aa04408c170c110136611"},
  "js/boot_loaders.js":{status:"M",hash:"79290c0d53f7b2fc8ccdfe6b1df197f62c17989d"},
  "tools/verify_oracle_prestige_p3c1.mjs":{status:"A",hash:"d7ce53ec4aebbb264b35217da116c3f1932b7c9c"},
  "tools/verify_oracle_prestige_browser.mjs":{status:"A",hash:"af80c5e54b02d31907f961ab3c262a7c9f287e89"},
  ".github/workflows/prestige-p3c1.yml":{status:"A",hash:"7e3af587c1d588d81c58dffdac5dd4b491a29eb2"},
  "docs/ORACLE_PRESTIGE_P3C1.md":{status:"A",hash:"cf8dba061c180cc5e636b8ed4b9bb332b782d018"},
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function oraclePrestigeBlock(hash){return `
/* ORACLE_PRESTIGE_P3C1_START */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyOraclePrestige}=await import('./verify_oracle_prestige_p3c1_provenance.mjs');
 verifyOraclePrestige(expected);process.exit(0);
}
/* ORACLE_PRESTIGE_P3C1_END */
`;}
export function verifyOraclePrestige(expectedHelper){
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected=[...Object.entries(approved).map(([p,x])=>x.status+"\t"+p),"A\t"+HELPER,"M\t"+OWN].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").filter(Boolean).sort(),expected,"unreviewed P3-C.1 extension");
 for(const [p,x] of Object.entries({...approved,[HELPER]:{hash:expectedHelper}})){
  assert.equal(git("rev-parse","HEAD:"+p),x.hash,p);
  assert.equal(git("hash-object","--path="+p,p),x.hash,p);
 }
 const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');";
 const historical=git("show",BASE+":"+OWN);
 assert.equal(historical.split(anchor).length,2);
 const expectedDispatcher=historical.replace(anchor,anchor+"\n"+oraclePrestigeBlock(expectedHelper));
 assert.equal(git("show","HEAD:"+OWN),expectedDispatcher);
 assert.equal(readFileSync(OWN,"utf8").trim(),expectedDispatcher);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
 const temp=mkdtempSync(join(tmpdir(),"oracle-prestige-history-")),checkout=join(temp,"accepted");
 try{
  git("worktree","add","--detach",checkout,BASE);
  execFileSync(process.execPath,[OWN],{cwd:checkout,stdio:"inherit"});
 }finally{try{git("worktree","remove","--force",checkout);}finally{rmSync(temp,{recursive:true,force:true});}}
 console.log("PASS exact P3-C.1 Oracle Prestige extension; unchanged P2-C provenance executed");
}
