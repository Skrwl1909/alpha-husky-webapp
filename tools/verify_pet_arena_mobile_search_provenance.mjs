/** Pin the exact mobile search repair and retain all previous release invariants. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const base='f0e0a8712aeb50883ac0bbf6ef73b861a24bc734';
const helper='tools/verify_pet_arena_mobile_search_provenance.mjs';
const owner='tools/verify_tactical_premium_integration.mjs';
const pinned={
  "css/pet_arena.css": "ff86bebc10859b69e82973c7b573e7e35071e970",
  "index.html": "256ed376eb3d08f7cba60b0d407d071476f474aa",
  "js/arena.js": "5d285002237609a92a9df212ee356b18aeb8d26d",
  "js/boot_loaders.js": "1ead9beb9979e09c8e79462a01092abbed1f7075",
  "tools/verify_pet_arena_browser.mjs": "1cb090a48875826cd1f2712bf56d700b1d1a6469"
};

export function verify() {
  const git=(...args)=>execFileSync('git',args,{maxBuffer:24*1024*1024});
  git('merge-base','--is-ancestor',base,'HEAD');
  assert.equal(git('diff','--name-only','-z','HEAD','--').length,0,'Dirty tracked candidate');
  assert.equal(git('ls-files','--others','--exclude-standard','-z','--','index.html','map.json',
     'tactical-ops-src','js','css','tools','images','assets','.github/workflows','docs').length,0,'Untracked release input');
  const actual=git('diff','--name-only','-z',base,'HEAD').toString().split('\0').filter(Boolean).sort();
  assert.deepEqual(actual,[...Object.keys(pinned),helper,owner].sort());
  for (const [name,sha] of Object.entries(pinned)) assert.equal(git('rev-parse','HEAD:'+name).toString().trim(),sha,name);
  for (const name of [helper,owner]) assert.deepEqual(readFileSync(name),git('show','HEAD:'+name),name);
  const temp=mkdtempSync(join(tmpdir(),'pet-mobile-'));const prior=join(temp,'base');
  try {
    git('worktree','add','--quiet','--detach',prior,base);
    execFileSync(process.execPath,[owner],{cwd:prior,stdio:'inherit'});
  } finally { try {git('worktree','remove','--force',prior)} finally {rmSync(temp,{recursive:true,force:true});} }
  console.log('PASS exact radar, bottom insets, cache and browser coverage; inherited production gates unchanged');
}
