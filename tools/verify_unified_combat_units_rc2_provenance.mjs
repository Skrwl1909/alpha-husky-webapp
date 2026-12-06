/** Verify the accepted RC2 exactly, plus only its reviewed QA overlay. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='023b6ed8f2651177e8e644383c1fd3184828ae99';
const TREE='da3bd0fa3257d168516c545d45a15c2869b2f6ac';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_unified_combat_units_rc2_provenance.mjs';
const HOUND='tools/verify_tactical_hound_directional.mjs';
const ANCHOR='/* tools/verify_integrated_production_rc1_provenance.mjs */';
const HOUND_SHA='7455c332f19711dfcbd90b7cbf7d3433e3d523f3';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();

export function dispatchBlock(helperSha){
 return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${helperSha}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCandidate}=await import('./${HELPER.slice(6)}');
 verifyCandidate(expected);process.exit(0);
}
`;
}

export function verifyCandidate(expectedHelper){
 git('merge-base','--is-ancestor',BASE,'HEAD');
 for(const [path,sha] of [[HELPER,expectedHelper],[HOUND,HOUND_SHA]]){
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
 const temp=mkdtempSync(join(tmpdir(),'unified-rc2-history-'));
 const checkout=join(temp,'integrated-rc1');
 try{
  // Recreate the exact approved tree using a private index, not the worktree.
  // Restoring only the three QA paths also works after a squash merge.
  const indexGit=(...args)=>execFileSync('git',args,{
   env:{...process.env,GIT_INDEX_FILE:join(temp,'index')},encoding:'utf8',
  }).trim();
  indexGit('read-tree','HEAD');
  indexGit('update-index','--force-remove','--',HELPER);
  for(const path of [OWNER,HOUND]){
   const [mode,type,sha]=git('ls-tree',BASE,'--',path).split(/\s+/);
   assert.equal(type,'blob',path);
   indexGit('update-index','--cacheinfo',mode,sha,path);
  }
  assert.equal(indexGit('write-tree'),TREE,'no change outside the reviewed QA files');

  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 }finally{
  try{git('worktree','remove','--force',checkout);}finally{rmSync(temp,{recursive:true,force:true});}
 }
 console.log('PASS Unified Combat Units exact RC2 assets and production, strict QA overlay, and unchanged Integrated RC1 history');
}
