/** Exact P3-B extension; preserve the previously merged P3-A and Atlas provenance. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const BASE='9dba3190118cf57bbde7ae6872b5c21fbff61368';
const TREE='d042d58ba63ff329b12b24a2f490fc1ae46bf5c2';
const own='tools/verify_tactical_premium_integration.mjs';
const helper='tools/verify_reward_guide_p3b_provenance.mjs';
const approved=Object.freeze({
 'index.html':{status:'M',hash:'6a8776bc8665b30debc536a896f636106b1c24bc'},
 'js/player_profile.js':{status:'M',hash:'d85469313f2e7c8561b59f4c597047a5356b592b'},
 'js/reward_guide_v1.js':{status:'A',hash:'9da8ed49b7f7219646e04efc01e3529751652070'},
 'tools/verify_reward_guide_v1.mjs':{status:'A',hash:'25c9be235d4b9e53d745c4ded330a8a18efde106'},
 'tools/verify_reward_guide_browser.mjs':{status:'A',hash:'d8680756bbea2416084b67403d8d14cb861ccb02'},
 '.github/workflows/reward-guide-p3b.yml':{status:'A',hash:'149d5fc6b20683f1147cf12cc9f7231fef2ce2a5'},
 'docs/REWARD_GUIDE_P3B.md':{status:'A',hash:'1b381889902ab57d795fdfe4efe7b0d69e62a52f'},
});
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
export function rewardGuideBlock(hash){return `
/* REWARD_GUIDE_P3B_START */
if (git('ls-tree','HEAD','${helper}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${helper}').trim(),expected,'P3-B helper commit mismatch');
 assert.equal(git('hash-object','--path=${helper}','${helper}').trim(),expected,'P3-B helper working mismatch');
 const {verifyRewardGuideP3B}=await import('./verify_reward_guide_p3b_provenance.mjs');
 verifyRewardGuideP3B(expected);process.exit(0);
}
/* REWARD_GUIDE_P3B_END */
`;}
export function verifyRewardGuideP3B(expectedHelper){
 assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'protected P3-A merged tree');
 git('merge-base','--is-ancestor',BASE,'HEAD');
 const expectedPaths=[...Object.entries(approved).map(([p,x])=>x.status+'\t'+p),'A\t'+helper,'M\t'+own].sort();
 assert.deepEqual(git('diff','--name-status','--no-renames',BASE,'HEAD').split('\n').filter(Boolean).sort(),expectedPaths,'unreviewed P3-B extension');
 for(const [path,entry] of Object.entries({...approved,[helper]:{hash:expectedHelper}})){
  assert.equal(git('rev-parse','HEAD:'+path),entry.hash,'unreviewed P3-B committed '+path);
  assert.equal(git('hash-object','--path='+path,path),entry.hash,'unreviewed P3-B working '+path);
 }
 const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');";
 const baseline=git('show',BASE+':'+own);
 assert.equal(baseline.split(anchor).length,2,'historical dispatcher anchor');
 const expected=baseline.replace(anchor,anchor+'\n'+rewardGuideBlock(expectedHelper));
 assert.equal(git('show','HEAD:'+own),expected,'unexpected historical dispatcher modification');
 assert.equal(readFileSync(own,'utf8').trim(),expected,'working dispatcher changed');
 git('diff','--exit-code','HEAD','--');
 assert.equal(git('ls-files','--others','--exclude-standard','--','index.html','tactical-ops-src','js','tools','images/tactical_ops','assets','.github/workflows','docs'),'','untracked release input');
 const temp=mkdtempSync(join(tmpdir(),'reward-guide-history-')),checkout=join(temp,'accepted');
 try{
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[own],{cwd:checkout,stdio:'inherit'});
 }finally{try{git('worktree','remove','--force',checkout);}finally{rmSync(temp,{recursive:true,force:true});}}
 console.log('PASS exact P3-B Reward Guide extension; unchanged P3-A provenance executed');
}
