/** Re-run released provenance on its unchanged commit and seal the exact Director delta. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['855be67fc9eed19b200abad08c3e3ee07f532f49'];
const TREE='61abd7a94e765f0d769cb7f7335c3191a388ff92';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_tactical_director_provenance.mjs';
const ANCHOR='/* tools/verify_tactical_physicality_provenance.mjs */';
const PINS=Object.freeze({
  ".github/workflows/tactical-arena-v1.yml": ["M", "100644", "0bc72fe236484aa97cf93a8be5564074000d50f5"],
  "docs/TACTICAL_GAMEPLAY_DIRECTOR_V1.md": ["A", "100644", "7e4ce20746d282398cde7e5849f819eab0cbacfa"],
  "index.html": ["M", "100644", "6848edf7e4fa9a8c210b2e252c2f21ca29b426d7"],
  "js/boot_loaders.js": ["M", "100644", "b0923aa4f9b9255177d43f7b1ae24679769214db"],
  "js/tactical_ops.js": ["M", "100644", "3851c382c8c99ae849ff8b040a7cfa640740d9d0"],
  "tactical-ops-src/styles.ts": ["M", "100644", "492d9a99f8d0e35f9361c930b21408dc26130f82"],
  "tactical-ops-src/ui/Battle.tsx": ["M", "100644", "85b12637d9ce5c969067c7a2ef5a6cc649d42ede"],
  "tactical-ops-src/ui/TacticalArena.tsx": ["M", "100644", "e05ea284a53aa747d039d1ac57c6da356b894cce"],
  "tactical-ops-src/ui/battlePresentation.ts": ["M", "100644", "6ecff6b35815d552d4795bbb5af0415f5eff8ae2"],
  "tactical-ops-src/ui/objectiveMoves.css": ["A", "100644", "01eb1d149b91c6d0d26ca6b400d5c8c9b3780d5b"],
  "tactical-ops-src/ui/objectiveMoves.ts": ["A", "100644", "4a1a4582b19df57822161f8282e442cd6c8e3b71"],
  "tactical-ops-src/version.ts": ["M", "100644", "cedfe871e737b3e8093d25c6cfaf28a1b5b4dca2"],
  "tools/final_rc_css_profile.mjs": ["M", "100644", "bdde5851e785883de18cd00434e52e50206f527c"],
  "tools/verify_tactical_arena_browser.mjs": ["M", "100644", "51c1334eed077e11dccdfb803d1ea3e59440389c"],
  "tools/verify_tactical_battlefield_p5.mjs": ["M", "100644", "0d2ce582f0abe15d47dda808eef3c6558f8d974d"],
  "tools/verify_tactical_battlefield_p5_browser.mjs": ["M", "100644", "69b0ac844a74872984b6c51cc8f8f0021af06bb1"],
});
const gitRaw=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:24*1024*1024});
const git=(...args)=>gitRaw(...args).trim();

function entry(ref,path,mode,blob) {
  assert.equal(git('ls-tree',ref,'--',path),
    `${mode} blob ${blob}\t${path}`,
    'unreviewed blob or file mode: '+path);
}
function workingBlob(path,hash) {
  assert(lstatSync(path).isFile(),'expected regular working file: '+path);
  assert.equal(git('hash-object','--no-filters',path),hash,'unreviewed working blob: '+path);
}

export function tacticalDirectorBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyTacticalDirector}=await import('./verify_tactical_director_provenance.mjs');
 verifyTacticalDirector(expected);process.exit(0);
}
`;
}

export function verifyTacticalDirector(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #437 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #437 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Tactical Gameplay Director V1 path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #437 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,tacticalDirectorBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Tactical Gameplay Director V1 source, assets, workflow and generated artifacts on published immutable #437');

  const folder=mkdtempSync(join(tmpdir(),'tactical-visual-evolution-history-'));
  const checkout=join(folder,'base');
  let added=false;
  try {
    git('worktree','add','--quiet','--detach',checkout,BASE);
    added=true;
    execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
  } finally {
    // Git may register a worktree before it runs out of disk or otherwise fails.
    // Remove only this invocation's checkout, never a tracked predecessor.
    try {
      if (!added && git('worktree','list','--porcelain').split('\n').includes('worktree '+checkout.replaceAll('\\','/'))) {
        added=true;
      }
      if (added) git('worktree','remove','--force',checkout);
    } finally { rmSync(folder,{recursive:true,force:true}); }
  }
  console.log('PASS unmodified #437, #436, #432, #431, #430 and #429 provenance');
}
