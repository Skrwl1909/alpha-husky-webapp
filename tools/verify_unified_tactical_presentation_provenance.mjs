/** Seal the exact shared tactical presentation successor to published #432. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='2c855b9e83f7f52354a7c21e39c908700566afe3';
const TREE='ea3bc61bbabc639f0a6ee49bfdfa53e3c190cb57';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_unified_tactical_presentation_provenance.mjs';
const ANCHOR='/* tools/verify_tactical_dead_relay_art_provenance.mjs */';
const PINS=Object.freeze({
  // Explicitly reviewed path/status/mode/blob, including generated artifacts.
  // SEAL START
  ".github/workflows/tactical-premium-presentation-v1.yml": ["A", "100644", "2debab4cff4594740b0d8558aa7d8720661cec95"],
  "docs/TACTICAL_PREMIUM_PRESENTATION_V1.md": ["A", "100644", "0c2ce086fe0cb19e01d6aa475081c4bbef705dff"],
  "docs/third-party/cinderbanner.MIT.txt": ["A", "100644", "4d809b2b325567d36b7c3f6dfc1b5d2778b2bdff"],
  "index.html": ["M", "100644", "dc5ebf2c69dc4af142c0cec2510f3f76805bfc23"],
  "js/boot_loaders.js": ["M", "100644", "a5f9dd97a52ee3285c41cdf62f867e2e4b5a4f9b"],
  "js/tactical_ops.js": ["M", "100644", "f2c0975327970ad34ce740467fc7bdaa1436bd6b"],
  "tactical-ops-src/styles.ts": ["M", "100644", "ecffb7a085ec5080d303a3fefc2b9e9b14ec1417"],
  "tactical-ops-src/ui/Battle.tsx": ["M", "100644", "9d1dc41a824ff87518f6ba1b2a685d9aa79337a2"],
  "tactical-ops-src/ui/TacticalArena.tsx": ["M", "100644", "ed17353128eb692ee6c04e991cf98f40d6536f77"],
  "tactical-ops-src/ui/combatPresentation/SkinnedActor.tsx": ["M", "100644", "2f33702ddf2fe304c9355529b2336ef05d00bc91"],
  "tactical-ops-src/ui/combatPresentation/TacticalHybrid.ts": ["A", "100644", "9518fdc9694a521d206227d883f552c9c38999e8"],
  "tactical-ops-src/ui/combatPresentation/arenaPresentation.test.mjs": ["A", "100644", "4cc1092496ff01f4ffd6c753064a77603a62b5c3"],
  "tactical-ops-src/ui/combatPresentation/arenaPresentation.ts": ["A", "100644", "c7259556e277564e3410b6d2a974261ae31ef4ef"],
  "tactical-ops-src/ui/combatPresentation/observer.test.mjs": ["M", "100644", "7935f70465717de9ec39272b350f3dc2342198ef"],
  "tactical-ops-src/ui/combatPresentation/observer.ts": ["M", "100644", "5b3ae233d1908c012dc7a2f26eb7dc8be0d97c69"],
  "tactical-ops-src/ui/combatPresentation/tacticalLens.ts": ["A", "100644", "b17243023459388fa79d181d8aac71efb7a6ba8c"],
  "tactical-ops-src/ui/combatPresentation/tacticalPose.ts": ["A", "100644", "3c191c8e3cede92316003870ef7211ba858b2f5d"],
  "tactical-ops-src/ui/tacticalHybrid.css": ["A", "100644", "7a6cc9071febced66be771de74a9ceb9b66dee8a"],
  "tactical-ops-src/version.ts": ["M", "100644", "8aff9601104b9103a8fb4701d5eb7ca66d52c450"],
  "tools/combat_presentation_qa/capture_frames.mjs": ["A", "100644", "b4ad77e357a35e88870626ed4ee6d296538f65c9"],
  "tools/combat_presentation_qa/courier_hybrid.mjs": ["A", "100644", "2aa58561e3fc653723fba0310a62a04c16fafeee"],
  "tools/combat_presentation_qa/verify_ab.mjs": ["M", "100644", "a91647e9ae255ee1d1370f38886770c9e5feeed3"],
  "tools/combat_presentation_qa/verify_survival_motion.mjs": ["M", "100644", "7adfb1626666be8449df4bd953088ccbc51e3e88"],
  "tools/final_rc_css_profile.mjs": ["M", "100644", "3cebd3445ddbac2074677d333e8bc0196cf48dd4"],
  "tools/verify_tactical_alpha_directional_browser.mjs": ["M", "100644", "757f27363371eda24fd7cc0f2fb283530393dc80"],
  "tools/verify_tactical_arena_browser.mjs": ["M", "100644", "70d70ffe9268213d1cac8853570dfcee4a5f49c0"],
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

export function unifiedTacticalBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyUnifiedTactical}=await import('./verify_unified_tactical_presentation_provenance.mjs');
 verifyUnifiedTactical(expected);process.exit(0);
}
`;
}

export function verifyUnifiedTactical(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #432 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Unified Tactical Presentation V1 path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #434 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,unifiedTacticalBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Unified Tactical Presentation V1 source, assets, workflow and generated artifacts on published immutable #432');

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
