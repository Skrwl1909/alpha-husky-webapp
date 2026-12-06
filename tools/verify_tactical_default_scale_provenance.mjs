/** Exact visual hotfix overlay; re-run the complete, unchanged RC2 proof. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='92072f77a90b943f04bafa9b9c78aeac47d900c1';
const TREE='94e0eee6e9503dad3b1db45aeb77e6584fb7bc3d';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_tactical_default_scale_provenance.mjs';
const ANCHOR='/* tools/verify_unified_combat_units_rc2_provenance.mjs */';
const APPROVED={
 "js/boot_loaders.js": [
  "M",
  "3deefd48062b190a63844a80f01aa69d03f2b3f1"
 ],
 "js/tactical_ops.js": [
  "M",
  "62eae7b7b11967e96c43ca0b7247f17b9628fc82"
 ],
 "tactical-ops-src/ui/combatPresentation/unitPresentation.css": [
  "M",
  "2688f97bb2dd2b39f98da6271a28da2e4c40f2ca"
 ],
 "tactical-ops-src/version.ts": [
  "M",
  "589bc6cf816aae252594fd71bb03150fa3c600b4"
 ],
 "tools/final_rc_css_profile.mjs": [
  "M",
  "1b527b43251e87aa458f1ffe94ce47b1086d34f9"
 ],
 "tools/verify_tactical_default_scale_browser.mjs": [
  "A",
  "02876a9383d63c74d4305f2d4b20e7ff80d56b02"
 ]
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();

export function dispatchBlock(hash) {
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

export function verifyCandidate(expectedHelper) {
 assert.equal(git('rev-parse',BASE+'^{tree}'),TREE);
 git('merge-base','--is-ancestor',BASE,'HEAD');
 const expected=[...Object.entries(APPROVED).map(([path,[kind]])=>kind+'\t'+path),'A\t'+HELPER,'M\t'+OWNER].sort();
 assert.deepEqual(git('diff','--name-status','--no-renames',BASE,'HEAD').split('\n').sort(),expected);
 for(const [path,[,sha]] of [...Object.entries(APPROVED),[HELPER,['A',expectedHelper]]]){
  assert.equal(git('rev-parse','HEAD:'+path),sha,path);
  assert.equal(git('hash-object','--path='+path,path),sha,path);
 }
 const original=git('show',BASE+':'+OWNER);
 assert.equal(original.split(ANCHOR).length,2);
 const exact=original.replace(ANCHOR,dispatchBlock(expectedHelper)+ANCHOR);
 assert.equal(git('show','HEAD:'+OWNER),exact);
 assert.equal(readFileSync(OWNER,'utf8').trim(),exact);
 git('diff','--exit-code','HEAD','--');
 assert.equal(git('ls-files','--others','--exclude-standard','--','index.html','map.json',
  'tactical-ops-src','js','css','tools','images/tactical_ops','assets','.github/workflows','docs'),'');
 const temp=mkdtempSync(join(tmpdir(),'default-unit-scale-history-'));
 const checkout=join(temp,'rc2-final');
 try {
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 }finally {
  try{git('worktree','remove','--force',checkout);}finally{rmSync(temp,{recursive:true,force:true});}
 }
 console.log('PASS exact Default/Lunar scale hotfix and unchanged Unified Combat Units RC2 provenance');
}
