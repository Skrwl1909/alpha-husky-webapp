/** Verify the exact Living Frostborn gallery delta on immutable published #431. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='a5301ca634cf063df430db7b3f1091a97c62ffce';
const TREE='de858ff6b6a5fc92c78bc1aa3744c86763bebd09';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_living_frostborn_provenance.mjs';
const ANCHOR='/* tools/verify_tactical_visual_evolution_provenance.mjs */';
const PINS=Object.freeze({
  // Explicitly reviewed path/status/mode/blob, including generated artifacts.
  // SEAL START
  "assets/skins/frostborn_idle_v1.avif": ["A", "100644", "eb00d070de4d7a6ba710efde3346f83dcfa16ae2"],
  "docs/character-pipeline/LIVING_FROSTBORN_GALLERY_V1.md": ["A", "100644", "557f9a17c5afe59adeed59470e6344757f0a3bc5"],
  "index.html": ["M", "100644", "b89968efee0b9582bae7fa7688f9641578f82c1c"],
  "js/boot_loaders.js": ["M", "100644", "13d628e9e7192cd5026fdf3c9d41e243b6f95660"],
  "js/skins.js": ["M", "100644", "c901d6704c9c7a7357562751394312c28b21d741"],
  "tools/verify_player_armory_browser.mjs": ["M", "100644", "77be013d6c8ce0abaa83c40d5b39b2e1336116ba"],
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

export function livingFrostbornBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyLivingFrostborn}=await import('./verify_living_frostborn_provenance.mjs');
 verifyLivingFrostborn(expected);process.exit(0);
}
`;
}

export function verifyLivingFrostborn(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #431 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Living Frostborn Gallery V1 path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #431 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,livingFrostbornBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Living Frostborn Gallery V1 source, assets, workflow and generated artifacts on published immutable #431');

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
  console.log('PASS unmodified Tactical Visual Evolution #431, Living Combat #430 and Player Experience #429 provenance');
}
