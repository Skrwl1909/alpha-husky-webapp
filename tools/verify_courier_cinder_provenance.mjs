/** Seal the exact Tactical Ops Premium Visual Evolution successor to published #434. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='b5c23371988f612c718cebbd720729402e9f387a';
const TREE='735340873a7698fb83358f6e7fbb36a53f9e34a4';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_courier_cinder_provenance.mjs';
const ANCHOR='/* tools/verify_courier_spatial_provenance.mjs */';
const PINS=Object.freeze({
  // Explicitly reviewed path/status/mode/blob, including generated artifacts.
  // SEAL START
  ".github/workflows/courier-spatial-v1.yml": ["M", "100644", "e1037a8cbc5a9ed3c86db79aea0b4ae516506617"],
  "docs/COURIER_CINDER_SPATIAL_V1.md": ["A", "100644", "193e123740e6abb9bb0b06460ab7ff1862b4fdcc"],
  "docs/third-party/three.MIT.txt": ["A", "100644", "cf781430404b0ae0ba7d8dea3457a3515dd7c9b9"],
  "images/tactical_ops/courier_spatial_v1/frost-deck.webp": ["A", "100644", "90c901885e0d5f71a71a0cd07837b8bf771a98f3"],
  "images/tactical_ops/courier_spatial_v1/frozen-rock.webp": ["A", "100644", "1e58b233f1a2c8d3da3e21736f24253b950371d2"],
  "images/tactical_ops/courier_spatial_v1/relay-steel.webp": ["A", "100644", "4ea2db19e539f71f80466bc54a25082c2c1fe12e"],
  "index.html": ["M", "100644", "7f0c6c07fc70d3470601dd32395dc4c30d2e5cfb"],
  "js/boot_loaders.js": ["M", "100644", "dde5ad16f6a7b6f2935aac14265082f28499b1c4"],
  "js/courier_spatial_v1.js": ["A", "100644", "a045e0a2c9665f6b852dd1ae983b8c70ebc1de8b"],
  "js/tactical_ops.js": ["M", "100644", "99e83f2d6e24c02a5220ccb37f24df074f9155d9"],
  "package-lock.json": ["M", "100644", "a11f0e681c1fc3f5fd02da01e60e62b3fe6c4756"],
  "package.json": ["M", "100644", "ece7bf5e7fa791815c6301981772036fdd6b4b2c"],
  "tactical-ops-src/spatial/cinderComponents.js": ["A", "100644", "ce572f52a2da87ba898cd069ec0f99568bc89263"],
  "tactical-ops-src/spatial/courierProjection.ts": ["A", "100644", "f119d90e08f90be2cf689e26d1dc07b1048abdec"],
  "tactical-ops-src/spatial/courierScene.js": ["A", "100644", "1b2d8d907e4ffe33733855a2a2c68c7cfdd1c763"],
  "tactical-ops-src/spatial/entry.js": ["A", "100644", "4ef6b391148ba0bfe13626e12a1c3dec2024fa36"],
  "tactical-ops-src/ui/Battle.tsx": ["M", "100644", "7de100ef29762a2971cd549748f8148f0c75abe4"],
  "tactical-ops-src/ui/combatPresentation/CourierRoom.tsx": ["M", "100644", "183199a49b9b242007c431b930ab8b8e12b71845"],
  "tactical-ops-src/ui/combatPresentation/CourierSpatial.tsx": ["A", "100644", "c323e0e2e03009ac7f601aab2f9eb3e24c584b0e"],
  "tactical-ops-src/ui/courierRoom.css": ["M", "100644", "83091b05a19fa09e28f8ee758d846ce792371ef2"],
  "tactical-ops-src/ui/unitVisual.ts": ["M", "100644", "44c04c83aaa326d9cdba19255416d9056a001301"],
  "tactical-ops-src/version.ts": ["M", "100644", "d20617c2728faa252f9ee82e13efc0726c56f0e4"],
  "tools/build_courier_spatial.mjs": ["A", "100644", "f1d51fb0f02d8f9a26baf541f1aacd0989c37042"],
  "tools/combat_presentation_qa/courier_spatial.mjs": ["M", "100644", "27c26fa65caf3512fafbb26b9bcd2e661f1c712e"],
  "tools/final_rc_css_profile.mjs": ["M", "100644", "c1a6fb5d28909fcb07dd1080bc9ad7c89ecf63d1"],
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

export function courierCinderBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyCourierCinder}=await import('./verify_courier_cinder_provenance.mjs');
 verifyCourierCinder(expected);process.exit(0);
}
`;
}

export function verifyCourierCinder(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #434 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Courier Cinder Spatial V1 path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #434 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,courierCinderBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Courier Cinder Spatial V1 source, assets, workflow and generated artifacts on published immutable #434');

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
  console.log('PASS unmodified #434, #432, #431, #430 and #429 provenance');
}
