/** Verify the exact candidate delta and run accepted historical checks unchanged. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="b33a2e54f03e360d978765cf2e0038d8fbee5ca6", BASE_TREE="37f992f17c4067b417a3ecf97972d02ad304680b";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_tactical_contact_sync_provenance.mjs", ANCHOR="/* tools/verify_campaign_op03_c11_close_provenance.mjs */";
const approved={
  ".github/workflows/tactical-battlefield-vnext.yml": [
    "M",
    "3c027899138f902016542621483b2333f3eae808"
  ],
  "js/boot_loaders.js": [
    "M",
    "b41e26216812f0c611de4a4aea738d09d4e71923"
  ],
  "js/tactical_ops.js": [
    "M",
    "70376caa638323b3559f6b0e819aaa368ebae6c1"
  ],
  "tactical-ops-src/store/battleStore.ts": [
    "M",
    "ba0cc4dfcb056deafb4583ec7ef735a6cb3b5327"
  ],
  "tactical-ops-src/tactical.css": [
    "M",
    "6e10aaa052bdd779cb53c1d47a6e0c8af348c657"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "5ade483644d107ccbb1d84c902358fd1bb6832b3"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "71c207b5f7f1a0e710226c3f047c7f7282a4f69d"
  ],
  "tools/final_rc_css_profile.mjs": [
    "M",
    "56c3c648822c7751ec00ea011647775fa66ec886"
  ],
  "tools/verify_tactical_contact_sync_browser.mjs": [
    "A",
    "b059423a049ba4fffea265165cdb321aaf495b7a"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function dispatchBlock(hash){
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCandidate}=await import('./${HELPER.slice(6)}');
 verifyCandidate(expected);process.exit(0);
}
`;
}
export function verifyCandidate(expectedHelper){
  assert.equal(git("rev-parse",BASE+"^{tree}"),BASE_TREE);
  git("merge-base","--is-ancestor",BASE,"HEAD");
  const expected=[...Object.entries(approved).map(([path,[status]])=>status+"\t"+path),"A\t"+HELPER,"M\t"+OWNER].sort();
  assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),expected);
  for(const [path,[status,hash]] of Object.entries(approved)){
    if(status!=="D"){
      assert.equal(git("rev-parse","HEAD:"+path),hash,path);
      assert.equal(git("hash-object","--path="+path,path),hash,path);
    }
  }
  const original=git("show",BASE+":"+OWNER);
  assert.equal(original.split(ANCHOR).length,2);
  const dispatcher=original.replace(ANCHOR,dispatchBlock(expectedHelper)+ANCHOR);
  assert.equal(git("show","HEAD:"+OWNER),dispatcher);
  assert.equal(readFileSync(OWNER,"utf8").trim(),dispatcher);
  git("diff","--exit-code","HEAD","--");
  assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","tactical-ops-src","js","css","tools","images/tactical_ops","assets",".github/workflows","docs"),"");
  const temp=mkdtempSync(join(tmpdir(),"contact-history-")),check=join(temp,"accepted");
  try{
    git("worktree","add","--detach",check,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:check,stdio:"inherit"});
  }finally{try{git("worktree","remove","--force",check);}finally{rmSync(temp,{recursive:true,force:true});}}
  console.log("PASS candidate delta and unchanged historical provenance: "+HELPER);
}
