/** Pin the approved composition and run the verified #407 provenance unchanged. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const base="51552a6a69d65eba3fe07a8bf77770f3a66ed32c", stack="a0ac85b67ded7b5a598941ee2e58ab5a97a28fcc";
const helper="tools/verify_pet_arena_ranked_search_provenance.mjs", owner="tools/verify_tactical_premium_integration.mjs";
const approved={
  "css/pet_arena.css": "5c7880beacc6290aaedd1ff7df5f2a36d9b23a33",
  "js/arena.js": "a1b62d1e5a3dec3296badef815eccc0c480208ac",
  "js/boot_loaders.js": "2b1856ef7d3afa86350e45eb702377044a99695b",
  "index.html": "a42ca65f1fb207b3bedd7b12bb0dfd207dfbe137",
  "docs/pet-arena-match-search.md": "e6e270b5163571b01a1d58f831cbd58ff3a2f0bf",
  "tools/verify_pet_arena_browser.mjs": "67d81b9d2e0f1ed09963ca3cc50d22a76a54cca0",
  "tools/verify_pet_arena_match_search_provenance.mjs": "88a7aeb0cf42c50c391a05f2c726149feae5661e"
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
 console.log('PASS exact reviewed Match Search + Rank Hall composition; sealed #407 history');
}
