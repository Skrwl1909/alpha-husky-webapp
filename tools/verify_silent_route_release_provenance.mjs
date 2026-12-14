/** Re-run released provenance on its unchanged commit and seal the exact Silent Route release delta. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['2889af91a351ab76e6785454a325a20d27d304bc'];
const TREE='5eb454e8cb93ee1c8f89ead5c3ef79ddf6554983';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_silent_route_release_provenance.mjs';
const ANCHOR='/* tools/verify_tactical_allies_v3_provenance.mjs */';
const PINS=Object.freeze({
  ".github/workflows/tactical-premium-presentation-v1.yml": [
    "M",
    "100644",
    "fc3a55869c7a8516a162b232d15d975afb4562bc"
  ],
  "images/tactical_ops/bloodmoon_whisper_v1_living_v1/idle/back_idle.webp": [
    "A",
    "100644",
    "948c7779e2ea5115ced94f1523d5164cba4f9ad8"
  ],
  "images/tactical_ops/bloodmoon_whisper_v1_living_v1/idle/front_idle.webp": [
    "A",
    "100644",
    "76c70e85bbc2e56d8e77588151866fd83fac5286"
  ],
  "images/tactical_ops/bloodmoon_whisper_v1_living_v1/idle/left_idle.webp": [
    "A",
    "100644",
    "3c1dd8769332dbcbbb6578d407dfc042092fccca"
  ],
  "images/tactical_ops/bloodmoon_whisper_v1_living_v1/idle/right_idle.webp": [
    "A",
    "100644",
    "ed458ec7db992ba4747d05cfa166e48f4fb14a87"
  ],
  "images/tactical_ops/shadow_living_v3_1_contact/back.webp": [
    "A",
    "100644",
    "75e241142f8e86941b8ceabbbbc6ec9b8b19f5ba"
  ],
  "index.html": [
    "M",
    "100644",
    "a4054c9771570ac1aeb0f271c57d17ec3e1b5699"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "d4622c58b2dc0ffe5db1246a662ff6fce12fb645"
  ],
  "js/tactical_ops.js": [
    "M",
    "100644",
    "8790289f6c18339cd77414d0a5a112083dbe0127"
  ],
  "tactical-ops-src/ui/App.tsx": [
    "M",
    "100644",
    "5f1088908d4de593e3392a106453d53f3913e8ee"
  ],
  "tactical-ops-src/ui/Battle.tsx": [
    "M",
    "100644",
    "a9fbad3383b9c3687ed16fe3c265b3086ba49206"
  ],
  "tactical-ops-src/ui/CampaignReplay.tsx": [
    "M",
    "100644",
    "066f7f1d46a527c7d3eb14c25b62067f5656de11"
  ],
  "tactical-ops-src/ui/combatPresentation/SkinnedActor.tsx": [
    "M",
    "100644",
    "7d06a17464d00511105d1174ec69a2e05f043860"
  ],
  "tactical-ops-src/ui/combatPresentation/tacticalCharacterManifest.ts": [
    "M",
    "100644",
    "02b048603940483473265b9bc78332bac74a02c0"
  ],
  "tactical-ops-src/version.ts": [
    "M",
    "100644",
    "3b6536ff0ec7f395c6b8ce44275628bccb432ce5"
  ],
  "tools/verify_bloodmoon_idle_browser.mjs": [
    "A",
    "100644",
    "ac6200d7f5baf6e1c5c247601585b30e592285c4"
  ],
  "tools/verify_campaign_replay_browser.mjs": [
    "M",
    "100644",
    "7835f1ab9232c4fd1ff5c050626a2dd4d73be3fa"
  ],
  "tools/verify_shadow_v3_mend_browser.mjs": [
    "M",
    "100644",
    "ce2fcbf6a8d9ae0cab8060e7ee60ac5bae3502ce"
  ],
  "tools/verify_tactical_battlefield_p5_browser.mjs": [
    "M",
    "100644",
    "f24e72d4c41ab81c616a2076e82efc79e695c869"
  ]
} );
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

export function silentRouteReleaseBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifySilentRouteRelease}=await import('./verify_silent_route_release_provenance.mjs');
 verifySilentRouteRelease(expected);process.exit(0);
}
`;
}

export function verifySilentRouteRelease(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #442 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #442 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Silent Route release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #442 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,silentRouteReleaseBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Silent Route release source, assets, workflow and generated artifacts on published immutable #442');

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
  console.log('PASS unmodified #442, #441, #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
