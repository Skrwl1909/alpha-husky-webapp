/** Pin the approved composition and run the verified #407 provenance unchanged. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const base="51552a6a69d65eba3fe07a8bf77770f3a66ed32c", stack="1af8465ff8449f7c5ea687640f7bf42c1c6b0fe6";
const helper="tools/verify_pet_arena_ranked_signal_provenance.mjs", owner="tools/verify_tactical_premium_integration.mjs";
const approved={
  "css/pet_arena.css": "5c7880beacc6290aaedd1ff7df5f2a36d9b23a33",
  "js/arena.js": "4e60033ba34f4bed894ae31dcc65eda0e09ed237",
  "js/boot_loaders.js": "0014f0e11f69b7ff9f20d9a5263230cc6f8c836d",
  "index.html": "5e578dec2a9254386963acbca264304aa941d671",
  "docs/pet-arena-match-search.md": "e6e270b5163571b01a1d58f831cbd58ff3a2f0bf",
  "tools/verify_pet_arena_browser.mjs": "befe65beca8b1b849938caf8afd31989188d02fb",
  "tools/verify_pet_arena_match_search_provenance.mjs": "88a7aeb0cf42c50c391a05f2c726149feae5661e",
  "tools/verify_pet_arena_own_signal_provenance.mjs": "660a4c9c0ea06a97291486d2156546ece89fde32"
};
export function verify() {
 const git=(...args)=>execFileSync('git',args,{maxBuffer:24*1024*1024});
 git('merge-base','--is-ancestor',base,'HEAD');
 git('merge-base','--is-ancestor',stack,'HEAD');
 assert.equal(git('diff','--name-only','-z','HEAD','--').length,0,'Dirty tracked candidate');
 assert.equal(git('ls-files','--others','--exclude-standard','-z','--','index.html','map.json',
   'tactical-ops-src','js','css','tools','images','assets','.github/workflows','docs').length,0,'Untracked release input');
 const actual=git('diff','--name-only','-z',base,'HEAD').toString().split('\0').filter(Boolean).sort();
 assert.deepEqual(actual,[...Object.keys(approved),owner,helper].sort());
 for(const [name,sha] of Object.entries(approved)) assert.equal(git('rev-parse','HEAD:'+name).toString().trim(),sha,name);
 for(const name of [owner,helper]) assert.deepEqual(readFileSync(name),git('show','HEAD:'+name),name);
 const temp=mkdtempSync(join(tmpdir(),'pack-signal-main-')), prior=join(temp,'base');
 try {
   git('worktree','add','--quiet','--detach',prior,base);
   execFileSync(process.execPath,[owner],{cwd:prior,stdio:'inherit'});
 } finally {
   try {git('worktree','remove','--force',prior);} finally{rmSync(temp,{recursive:true,force:true});}
 }
 console.log('PASS exact reviewed Pack Signal + Rank Hall composition; sealed #407 history');
}
