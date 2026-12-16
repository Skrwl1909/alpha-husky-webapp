/** Verify the sealed frontend delta, then rerun the unchanged production provenance on #455. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASES=['0a56ef904490c5e869dee06a025b9b91ad56d6f8'];
const TREE='818033eec975eba37aa99aea9607e862e6f24e80';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_recovery_wheel_rc3_provenance.mjs';
const ANCHOR='/* tools/verify_last_howl_next_provenance.mjs */';
const PINS=Object.freeze({
  "images/slots/recovery-v1/action_blank.webp": [
    "A",
    "100644",
    "5cb614716dfeb95f0171c7e7d60bc11adba7f4ab"
  ],
  "images/slots/recovery-v1/bones.webp": [
    "A",
    "100644",
    "78da2df82c6d5994c72fe0cec34838aa4a101dc5"
  ],
  "images/slots/recovery-v1/chamber.webp": [
    "A",
    "100644",
    "a7e48936f27214db7e60ef346077eafd3cdf6b92"
  ],
  "images/slots/recovery-v1/ledger_shard.webp": [
    "A",
    "100644",
    "3fe9ff05884b22dc78725aa9440934209931f42d"
  ],
  "images/slots/recovery-v1/ledger_unlock.mp3": [
    "A",
    "100644",
    "b7f5c38d1f8f676045da300d18fe86c306e16030"
  ],
  "images/slots/recovery-v1/reveal_common.webp": [
    "A",
    "100644",
    "34e1470c006c0131b7949d8d2f27dbbfb19e09e2"
  ],
  "images/slots/recovery-v1/reveal_jackpot.webp": [
    "A",
    "100644",
    "fbeeb75740e69d0b46f141dd01655d79b497e053"
  ],
  "images/slots/recovery-v1/reveal_pedestal.webp": [
    "A",
    "100644",
    "400e59e2f6f0d36469bf10c6956c2fc619e088bd"
  ],
  "images/slots/recovery-v1/reveal_rare.webp": [
    "A",
    "100644",
    "d6222a8fa1507a8098e03e0b04ac416d55178a64"
  ],
  "images/slots/recovery-v1/reward_common.mp3": [
    "A",
    "100644",
    "0eee6db106b2f16b9090ef4d24edaa1b52ce7339"
  ],
  "images/slots/recovery-v1/reward_jackpot.mp3": [
    "A",
    "100644",
    "410e9ec2ec1be5014420acaab9df3fdee837d012"
  ],
  "images/slots/recovery-v1/reward_rare.mp3": [
    "A",
    "100644",
    "df28273d6842a732e8a02a7d67547011d16836f0"
  ],
  "images/slots/recovery-v1/rune_dust.webp": [
    "A",
    "100644",
    "960c24ed6dbb51f3a803c6d3c0e30b7bcede6a21"
  ],
  "images/slots/recovery-v1/scrap.webp": [
    "A",
    "100644",
    "7ce227378ecc24a163535c9affb7f937475976fd"
  ],
  "images/slots/recovery-v1/segment_texture.webp": [
    "A",
    "100644",
    "8e2a40553b7dfd1807e7bcd25b141047940dccf8"
  ],
  "images/slots/recovery-v1/stat_panel.webp": [
    "A",
    "100644",
    "b0a9e19a6ca888b6223a58766997de9fc5355e67"
  ],
  "images/slots/recovery-v1/tier_legendary.webp": [
    "A",
    "100644",
    "8868eb1ac1fdf6b42efd6ec7673f886f0792ad95"
  ],
  "images/slots/recovery-v1/tier_rare.webp": [
    "A",
    "100644",
    "2b1b887df56cc16fa87e959d6188f509b737053f"
  ],
  "images/slots/recovery-v1/tier_special.webp": [
    "A",
    "100644",
    "0199e6da2068d2762c7855996430e754a7badf23"
  ],
  "images/slots/recovery-v1/wheel_bezel.webp": [
    "A",
    "100644",
    "d8c3a54e03d5d610c878f7d92115885a66021e02"
  ],
  "images/slots/recovery-v1/wheel_hub.webp": [
    "A",
    "100644",
    "4e66eda83492cd0dbdf39b3224d1dbf7726e2f99"
  ],
  "images/slots/recovery-v1/wheel_start.mp3": [
    "A",
    "100644",
    "98473af7454e83ebc57f166aa438d9257f38acc9"
  ],
  "images/slots/recovery-v1/wheel_stop.mp3": [
    "A",
    "100644",
    "539248c2a368abba2e1390d4c04b65e87f47c364"
  ],
  "images/slots/recovery-v1/wheel_tick.mp3": [
    "A",
    "100644",
    "4409a61960d555b8ad77ad4eab6f77beacac67ef"
  ],
  "index.html": [
    "M",
    "100644",
    "b4a5cbba8dd8ac3fd9e2e0bc41472c93e1ce1d50"
  ],
  "js/boot_loaders.js": [
    "M",
    "100644",
    "ca9090ca9752cbe94828c8bc6f1367e4c700e073"
  ],
  "js/slots.js": [
    "M",
    "100644",
    "2a2600a6f100c7cda68e4132cba79f0ed9251558"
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

export function recoveryWheelRC3Block(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyRecoveryWheelRC3}=await import('./verify_recovery_wheel_rc3_provenance.mjs');
 verifyRecoveryWheelRC3(expected);process.exit(0);
}
`;
}

export function verifyRecoveryWheelRC3(expectedHelper) {
  const BASE=BASES.find(ref=>{
    try { git('merge-base','--is-ancestor',ref,'HEAD');return true; } catch { return false; }
  });
  assert(BASE,'reviewed #455 production commit is not in candidate history');
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #455 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Recovery Wheel RC3 release path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #455 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,recoveryWheelRC3Block(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Recovery Wheel RC3 release source, assets, workflow and generated artifacts on published immutable #455');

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
  console.log('PASS unmodified #455, #454, #453, #452, #449, #450, #448, #445, #444, #443, #442, #441, #440, #439, #437, #436, #432, #431, #430 and #429 provenance');
}
