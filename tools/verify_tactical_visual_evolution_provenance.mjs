/** Seal the exact Tactical Ops Premium Visual Evolution successor to published #430. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='98baef35585e84af54365f3f7faa63fde7017dbe';
const TREE='0a116662cbc20b0e5d4285dd77a3183ce961fe2a';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_tactical_visual_evolution_provenance.mjs';
const ANCHOR='/* tools/verify_living_combat_provenance.mjs */';
const PINS=Object.freeze({
  // Explicitly reviewed path/status/mode/blob, including generated artifacts.
  // SEAL START
  "index.html": ["M", "100644", "e9800a9cabaa1daaf8e1c9b6f62dac62ecc06297"],
  "js/boot_loaders.js": ["M", "100644", "d751800568b74b367b889d38c6e7a6efd90e7e3f"],
  "js/tactical_ops.js": ["M", "100644", "f2e448baf4f86ed446f2538d6423dd83c36f30f7"],
  "tactical-ops-src/styles.ts": ["M", "100644", "778ba25879bbebed7763af80554d3b33f4f62dc1"],
  "tactical-ops-src/ui/Battle.tsx": ["M", "100644", "eea134e119118d6ac699e3237523f1f0a7836543"],
  "tactical-ops-src/ui/MotionActor.tsx": ["M", "100644", "6104411818b30f431acbc81d6bf74d85804482f9"],
  "tactical-ops-src/ui/tacticalVisualEvolution.css": ["A", "100644", "b6b2f561b2ae51b34cf908651c0f5dda08a79802"],
  "tactical-ops-src/ui/unitVisual.ts": ["M", "100644", "7db5283e707c2fae0b384110efca8a5ad46baf1f"],
  "tactical-ops-src/version.ts": ["M", "100644", "0d6b7576fc7a84c43a52b8e25225ae0282bb8f2c"],
  "tools/final_rc_css_profile.mjs": ["M", "100644", "49547686cdbae03afa101b57d3c01c61da5fca2a"],
  // SEAL END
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

export function visualEvolutionBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyTacticalVisualEvolution}=await import('./verify_tactical_visual_evolution_provenance.mjs');
 verifyTacticalVisualEvolution(expected);process.exit(0);
}
`;
}

export function verifyTacticalVisualEvolution(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #430 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Tactical Visual Evolution path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #430 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,visualEvolutionBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Tactical Visual Evolution source, assets, workflow and generated artifacts on published immutable #430');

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
  console.log('PASS unmodified Living Combat #430, Player Experience #429 and earlier provenance guards');
}
