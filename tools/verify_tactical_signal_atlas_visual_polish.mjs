/** Exact visual-only successor to the production Signal Atlas V3 specialization merge. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const BASE='3b67b44783456bcf64937bbb988ec874a0035283';
const TREE='35288326b9988b29d9a54d60a1e40cfe235970fa';
const own='tools/verify_tactical_premium_integration.mjs',helper='tools/verify_tactical_signal_atlas_visual_polish.mjs',manifest='tools/atlas_visual_polish_provenance.json';
const MANIFEST_SHA='108c971c364010dc1e6e9860a6d03a2c0f52d56d5cfb802240bcb1e44a38ffcb';
const git=(...a)=>execFileSync('git',a,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
export function visualPolishBlock(hash){return `
/* ATLAS_VISUAL_POLISH_START */
if (git('ls-tree','HEAD','${helper}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${helper}').trim(),expected,'visual polish helper commit mismatch');
 assert.equal(git('hash-object','--path=${helper}','${helper}').trim(),expected,'visual polish helper working mismatch');
 const {verifyAtlasVisualPolish}=await import('./verify_tactical_signal_atlas_visual_polish.mjs');
 verifyAtlasVisualPolish(expected);process.exit(0);
}
/* ATLAS_VISUAL_POLISH_END */
`;}
export function verifyAtlasVisualPolish(expectedHelper){
 assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'protected specialization tree');
 git('merge-base','--is-ancestor',BASE,'HEAD');
 const raw=readFileSync(manifest);
 assert.equal(createHash('sha256').update(raw).digest('hex'),MANIFEST_SHA,'manifest changed');
 const approved=JSON.parse(raw);
 assert.deepEqual(Object.keys(approved).sort(),['docs/SIGNAL_ATLAS_V3_VISUAL_POLISH.md','js/boot_loaders.js','js/tactical_ops.js','tactical-ops-src/ui/signalAtlas/SpecializationAtlas.tsx','tactical-ops-src/ui/signalAtlas/specializationAtlas.css','tactical-ops-src/version.ts','tools/verify_signal_atlas_v3_browser.mjs'].sort(),'unexpected source scope');
 assert.deepEqual(git('diff','--name-only','--no-renames',BASE,'HEAD').split('\n').filter(Boolean).sort(),[...Object.keys(approved),own,helper,manifest].sort(),'unreviewed visual polish extension');
 for(const [path,hash] of Object.entries(approved)){
  assert.equal(git('rev-parse','HEAD:'+path),hash,'unreviewed committed '+path);
  assert.equal(git('hash-object','--path='+path,path),hash,'unreviewed working '+path);
 }
 const anchor="const changed=head=>git('diff','--name-only',base,head).trim().split('\\n');";
 const baseline=git('show',BASE+':'+own);
 const expected=baseline.replace(anchor,anchor+'\n'+visualPolishBlock(expectedHelper));
 assert.notEqual(expected,baseline,'missing dispatcher anchor');
 assert.equal(git('show','HEAD:'+own),expected,'historical dispatcher changed');
 assert.equal(readFileSync(own,'utf8').trim(),expected,'working dispatcher changed');
 git('diff','--exit-code','HEAD','--');
 assert.equal(git('ls-files','--others','--exclude-standard','--','tactical-ops-src','js','tools','images/tactical_ops','assets','.github/workflows'),'','untracked release input');
 const temp=mkdtempSync(join(tmpdir(),'atlas-visual-history-')),checkout=join(temp,'accepted');
 try{
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,['tools/verify_tactical_premium_integration.mjs'],{cwd:checkout,stdio:'inherit'});
 }finally{try{git('worktree','remove','--force',checkout);}finally{rmSync(temp,{recursive:true,force:true});}}
 console.log('PASS exact Signal Atlas visual polish extension, protected gameplay/assets and unchanged historical provenance');
}
