/** Verify the exact candidate delta and run accepted historical checks unchanged. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {readFileSync,mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

const BASE="f704f1bc778eaebbb2c897c8e199b99329702dcb", BASE_TREE="77625da3714abda91e09db48d80fdcd2c4d871f1";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_campaign_op03_c11_close_provenance.mjs", ANCHOR="/* tools/verify_campaign_op03_c11_provenance.mjs */";
const approved={
  "docs/CAMPAIGN_OP03_C11_RC1.md": [
    "M",
    "e1cd0723883e3754733d22e6bbd37d521a6668d0"
  ],
  "js/boot_loaders.js": [
    "M",
    "eddcc6e395486948e1e4f60a2bebe2f48fca06eb"
  ],
  "js/tactical_ops.js": [
    "M",
    "bc4b9f6183dd449169f4393cbbd808e17ab94be9"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "9f590a6ba6a30261cd22799787b5be6a56431ed7"
  ],
  "tactical-ops-src/ui/OP03Cinematic.tsx": [
    "M",
    "4e55b89186405813cccd215ae14865861fd82950"
  ],
  "tactical-ops-src/ui/battlePresentation.ts": [
    "M",
    "0df7e5141d28c74d63969b6fcce3b9308b02c7fd"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "f11180a1f748e8297489ababb85fc32dec63be75"
  ],
  "tools/verify_campaign_cinematic_slow_browser.mjs": [
    "A",
    "23d37503d596413950bb8b5a5877ca9f0e818524"
  ],
  "tools/verify_tactical_battlefield_p5.mjs": [
    "M",
    "dd4bedb3c5c494315eae57c0883fae6b38584e9b"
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
  const temp=mkdtempSync(join(tmpdir(),"campaign-history-")),check=join(temp,"accepted");
  try{
    git("worktree","add","--detach",check,BASE);
    execFileSync(process.execPath,[OWNER],{cwd:check,stdio:"inherit"});
  }finally{try{git("worktree","remove","--force",check);}finally{rmSync(temp,{recursive:true,force:true});}}
  console.log("PASS candidate delta and unchanged historical provenance: "+HELPER);
}
