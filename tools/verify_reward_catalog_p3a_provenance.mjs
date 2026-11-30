/** Exact additive P3-A extension; run the previously approved Atlas provenance unchanged. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const BASE='54865057e3a2e7de98ad6d1cb9ee4fbbf72be148';
const TREE='c1f7a8fc95d3976a3c6b282a53febe9c75e77f5a';
const own='tools/verify_tactical_premium_integration.mjs';
const helper='tools/verify_reward_catalog_p3a_provenance.mjs';
const approved=Object.freeze({
 '.github/workflows/reward-catalog-p3a.yml':'b4fc6b2159eecc555451b752ae88abcfb0f6ff0a',
 'docs/REWARD_CATALOG_P3A_CONTRACT.md':'ad7d4282a90ca0b6b12cdd81671ee604cdcb042e',
 'js/reward_catalog_v1.js':'1e4710cbc65eb697260dc3ea3316887ca7f4eb01',
 'tools/fixtures/reward_catalog_v1.json':'02f08b96ec6c3ad8e5d4a3b2972b052c073cb74e',
 'tools/verify_reward_catalog_v1.mjs':'10a7448b040f67e68e8a3adf376e70eda2980760'
});
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
export function rewardCatalogBlock(hash){return `
/* REWARD_CATALOG_P3A_START */
if (git('ls-tree','HEAD','${helper}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${helper}').trim(),expected,'P3-A helper commit mismatch');
 assert.equal(git('hash-object','--path=${helper}','${helper}').trim(),expected,'P3-A helper working mismatch');
 const {verifyRewardCatalogP3A}=await import('./verify_reward_catalog_p3a_provenance.mjs');
 verifyRewardCatalogP3A(expected);process.exit(0);
}
/* REWARD_CATALOG_P3A_END */
`;}
export function verifyRewardCatalogP3A(expectedHelper){
 assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'protected Atlas visual-polish tree');
 git('merge-base','--is-ancestor',BASE,'HEAD');
 const expectedPaths=[...Object.keys(approved).map(p=>'A\t'+p),'A\t'+helper,'M\t'+own].sort();
 assert.deepEqual(git('diff','--name-status','--no-renames',BASE,'HEAD').split('\n').filter(Boolean).sort(),expectedPaths,'unreviewed P3-A extension');
 for(const [path,hash] of Object.entries({...approved,[helper]:expectedHelper})){
  assert.equal(git('rev-parse','HEAD:'+path),hash,'unreviewed P3-A committed '+path);
  assert.equal(git('hash-object','--path='+path,path),hash,'unreviewed P3-A working '+path);
 }
 const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');";
 const baseline=git('show',BASE+':'+own);
 assert.equal(baseline.split(anchor).length,2,'historical dispatcher anchor');
 const expected=baseline.replace(anchor,anchor+'\n'+rewardCatalogBlock(expectedHelper));
 assert.equal(git('show','HEAD:'+own),expected,'unexpected historical dispatcher modification');
 assert.equal(readFileSync(own,'utf8').trim(),expected,'working dispatcher changed');
 git('diff','--exit-code','HEAD','--');
 assert.equal(git('ls-files','--others','--exclude-standard','--','tactical-ops-src','js','tools','images/tactical_ops','assets','.github/workflows','docs'),'','untracked release input');
 const temp=mkdtempSync(join(tmpdir(),'reward-catalog-history-')),checkout=join(temp,'accepted');
 try{
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[own],{cwd:checkout,stdio:'inherit'});
 }finally{try{git('worktree','remove','--force',checkout);}finally{rmSync(temp,{recursive:true,force:true});}}
 console.log('PASS exact P3-A additive contract extension; previous Atlas provenance executed unchanged');
}
