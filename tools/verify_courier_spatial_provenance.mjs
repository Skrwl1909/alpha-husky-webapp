/** Seal the exact Tactical Ops Premium Visual Evolution successor to published #432. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='2c855b9e83f7f52354a7c21e39c908700566afe3';
const TREE='ea3bc61bbabc639f0a6ee49bfdfa53e3c190cb57';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_courier_spatial_provenance.mjs';
const ANCHOR='/* tools/verify_tactical_dead_relay_art_provenance.mjs */';
const PINS=Object.freeze({
  // Explicitly reviewed path/status/mode/blob, including generated artifacts.
  // SEAL START
  ".github/workflows/courier-spatial-v1.yml": ["A", "100644", "8d88bd52c60ab10e6f046cb646a54cb68876c173"],
  "docs/TACTICAL_COURIER_SPATIAL_V1.md": ["A", "100644", "eb2748eb8725f15b43a0a49d112def52b7819366"],
  "docs/third-party/cinderbanner.MIT.txt": ["A", "100644", "4d809b2b325567d36b7c3f6dfc1b5d2778b2bdff"],
  "index.html": ["M", "100644", "bf4f20ab357d641388d9ed32520d94e001947730"],
  "js/boot_loaders.js": ["M", "100644", "36d4a0f8353b88e90ee09cfe1d2dee0903d6c5ae"],
  "js/tactical_ops.js": ["M", "100644", "9372f27496afcee648f2402f5847437e2d19a200"],
  "tactical-ops-src/styles.ts": ["M", "100644", "12c76b78b9859775cd22802af6f0c67f3c171c5a"],
  "tactical-ops-src/ui/Battle.tsx": ["M", "100644", "8a63f6e086f1ff5effce578b0757ba621f9586a2"],
  "tactical-ops-src/ui/combatPresentation/CourierRoom.tsx": ["A", "100644", "b7ebe5a38b138d12739f14b2d01dbaf103e4e1e6"],
  "tactical-ops-src/ui/combatPresentation/courierCamera.ts": ["A", "100644", "37a369d5702a8cc296679298d051e162f6690163"],
  "tactical-ops-src/ui/combatPresentation/observer.test.mjs": ["M", "100644", "caf79ead33219af085d75ba148b2968b5e55dcac"],
  "tactical-ops-src/ui/combatPresentation/observer.ts": ["M", "100644", "24afdcbacbfa9bf1aead23ff5b8d2a47347e74f5"],
  "tactical-ops-src/ui/courierRoom.css": ["A", "100644", "17dc76f3e054df97d0eeff6931c3a685c79bceb4"],
  "tactical-ops-src/version.ts": ["M", "100644", "60c670925e1655072bbc1cb81d6300a4cc02873e"],
  "tools/combat_presentation_qa/courier_spatial.mjs": ["A", "100644", "7bcd363e37067161721907f6409ce90583bb8938"],
  "tools/final_rc_css_profile.mjs": ["M", "100644", "4f266916d6a006b665215fbc5432bc306d638178"],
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

export function courierSpatialBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyCourierSpatial}=await import('./verify_courier_spatial_provenance.mjs');
 verifyCourierSpatial(expected);process.exit(0);
}
`;
}

export function verifyCourierSpatial(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #432 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Courier Spatial V1 path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #432 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,courierSpatialBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Courier Spatial V1 source, assets, workflow and generated artifacts on published immutable #432');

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
  console.log('PASS unmodified #432, #431, #430 and #429 provenance');
}
