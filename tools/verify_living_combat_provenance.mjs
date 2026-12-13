/** Verify the exact Living Combat delta, then run all older guards on immutable #429. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='b17a8ae7dcdb040a914144b4b823cc01c86d5c1d';
const TREE='25fe1fc1202466f194125bf30ff78d25ec5dd561';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_living_combat_provenance.mjs';
const ANCHOR='/* tools/verify_player_experience_closure_provenance.mjs */';
const PINS=Object.freeze({
  // Explicitly reviewed candidate blobs, including the canonical generated files.
  // SEAL START
  ".github/workflows/equipment-progression-frost-ember.yml": ["M", "9a82cc22f3ec1860ff45c82668690ed549bb896c"],
  "images/tactical_ops/combat_fx/living-v1/alpha_rend.webp": ["A", "49b1ce9558f68cd52fd2d36c6d7960e0cb4635a7"],
  "images/tactical_ops/combat_fx/living-v1/alpha_strike.webp": ["A", "7c76ccc9312270192544ee3b00be3f1682e9d0ce"],
  "images/tactical_ops/combat_fx/living-v1/cnc_pressure.webp": ["A", "b4cb869dc72ac7b25178a8bf37aaeaa3bc26dc69"],
  "images/tactical_ops/combat_fx/living-v1/pet_bite.webp": ["A", "91ce0df378722538442d65afe0882729a8ea8c42"],
  "images/tactical_ops/combat_fx/living-v1/shadow_mend.webp": ["A", "6ed521235a7c6fee149fba3baf8de55ede29259f"],
  "images/tactical_ops/combat_fx/living-v1/shadow_pack_def_only.webp": ["A", "d6baf395fb0e9d44b4ba5a2c8b1ab5935a5bc157"],
  "index.html": ["M", "8c387e65bdbd84e7f7374b2db3457fcb05890ca5"],
  "js/boot_loaders.js": ["M", "76a427f3c20e217a64ecf406c9ea0ab34f71a472"],
  "js/tactical_ops.js": ["M", "5cd6785e6e696d4cc8f846db92cb88a117e02800"],
  "tactical-ops-src/audio.ts": ["M", "a69d04f1c05de812b51022088ee28a4ffde4d088"],
  "tactical-ops-src/store/battleStore.ts": ["M", "79f6e7e2de9fafc378e043d44df62ef1dae007c2"],
  "tactical-ops-src/styles.ts": ["M", "7a392a6474712519db7f63bc2dc17ca67529fd54"],
  "tactical-ops-src/ui/Battle.tsx": ["M", "f851ccd382c71001510fee79c3ba4cae699ade65"],
  "tactical-ops-src/ui/ConfirmedSkillFx.tsx": ["M", "cf8baafb09c47201f4924fe03f76a50c596e8f9c"],
  "tactical-ops-src/ui/MotionActor.tsx": ["M", "19a0de0d2e13a56734f89904c43cc39e8508a570"],
  "tactical-ops-src/ui/combatFxAtlas.ts": ["M", "d236c10aaac0a9e76a93d888392874877ee0676b"],
  "tactical-ops-src/ui/livingCombat.css": ["A", "876842e7a80125b58cf07cfd0921db52c416c7a4"],
  "tactical-ops-src/version.ts": ["M", "92df751cb3401cf3836d73c2ffa4af47f50ebfe2"],
  "tools/final_rc_css_profile.mjs": ["M", "07101d8b8310d7bae12353ea093f24537bbf71b8"],
  "tools/verify_tactical_combat_fx.mjs": ["M", "8a19358ee5c9efc3d237ba245f8a8f1fd68efb56"],
  "tools/verify_tactical_combat_fx_identity.mjs": ["M", "1c6994874ae3d76d1e7202597ef2be27ef389a54"],
  "tools/verify_tactical_combat_fx_readability.mjs": ["M", "073ce37a981c864b5503c9dc41dbb5a592ca3fd0"],
  // SEAL END
});

const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:24*1024*1024}).trim();
const entry=(rev,path,blob)=>assert.equal(
  git('ls-tree',rev,'--',path),
  `100644 blob ${blob}\t${path}`,
  'unreviewed blob or file mode: '+path
);

export function livingCombatBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyLivingCombat}=await import('./verify_living_combat_provenance.mjs');
 verifyLivingCombat(expected);process.exit(0);
}
`;
}

export function verifyLivingCombat(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable #429 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Living Combat path');
  for (const [path,[,hash]] of Object.entries({...PINS,[HELPER]:['A',expectedHelper]})) {
    entry('HEAD',path,hash);
    assert.equal(git('hash-object','--path='+path,path),hash,'unreviewed working blob: '+path);
  }
  const prior=git('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #429 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,livingCombatBlock(expectedHelper)+ANCHOR);
  assert.equal(git('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner+'\n','working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,git('hash-object','--path='+OWNER,OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  assert.equal(git('ls-files','--others','--exclude-standard','--',
    'index.html','map.json','world-map-v3','tactical-ops-src','js','css','tools','images','assets','.github/workflows','docs'),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Living Combat source, assets, workflow and generated artifacts on immutable #429');

  const folder=mkdtempSync(join(tmpdir(),'living-combat-history-'));
  const checkout=join(folder,'base');
  let added=false;
  try {
    git('worktree','add','--detach',checkout,BASE);
    added=true;
    execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
  } finally {
    try { if (added) git('worktree','remove','--force',checkout); }
    finally { rmSync(folder,{recursive:true,force:true}); }
  }
  console.log('PASS immutable #429 Player Experience and all earlier provenance checks');
}
