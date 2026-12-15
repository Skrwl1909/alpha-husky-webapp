/** Verify the sealed frontend delta, then rerun the unchanged production provenance on #454. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['b7d55eed1a5df2faba25cbb15f0d00aca6238532'];
const TREE='00edbc67c57c4f5710edc4a0993df0be0787bff6';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_last_howl_next_provenance.mjs';
const ANCHOR='/* tools/verify_pet_arena_gateway_provenance.mjs */';
const PINS=Object.freeze({
  "index.html": [
    "M",
    "100644",
    "e02a04b61b85956c488bdec8b8f453686706c863"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "121bd14eed38927c3dde860a67c1bcaf28d8cd49"
  ],
  "js/tactical_ops.js": [
    "M",
    "100644",
    "a7b1f55bd4d60d6b393e63130825cd03c486061d"
  ],
  "tactical-ops-src/ui/LastHowl.tsx": [
    "M",
    "100644",
    "a2e6dfbecb3b87193349b9d69f2361df4e646cf2"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "100644",
    "f35dc1cb7215b8ae24bb2b11b40d6e028dd76de4"
  ],
  "tools/verify_campaign_replay_browser.mjs": ["M", "100644", "15daa9f8ce9d96b759cc4fad08544dac3d379731"],
  "tools/verify_tactical_last_howl_rewards.mjs": ["M", "100644", "383d75219be8a038fe886f896c021046264dd495"],
  "tools/verify_tactical_last_howl_browser.mjs": [
    "M",
    "100644",
    "e8c80dbf1fddcd2e58c6f3e7cf3c0a627910aa07"
  ]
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

export function lastHowlNextBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyLastHowlNext}=await import('./verify_last_howl_next_provenance.mjs');
 verifyLastHowlNext(expected);process.exit(0);
}
`;
}

export function verifyLastHowlNext(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #454 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #454 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Last Howl next-run release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #454 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,lastHowlNextBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Last Howl next-run release source, assets, workflow and generated artifacts on published immutable #454');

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
  console.log('PASS unmodified #454, #453, #452, #449, #450, #448, #445, #444, #443, #442, #441, #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
