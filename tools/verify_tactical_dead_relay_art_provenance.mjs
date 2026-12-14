/** Seal the exact Tactical Ops Premium Visual Evolution successor to published #431. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {lstatSync,mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='a5301ca634cf063df430db7b3f1091a97c62ffce';
const TREE='de858ff6b6a5fc92c78bc1aa3744c86763bebd09';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_tactical_dead_relay_art_provenance.mjs';
const ANCHOR='/* tools/verify_tactical_visual_evolution_provenance.mjs */';
const PINS=Object.freeze({
  // Explicitly reviewed path/status/mode/blob, including generated artifacts.
  // SEAL START
  "images/tactical_ops/dead_relay_art/v2/alpha-back.webp": ["A","100644","63ef9642ac9472da63ca229023774587a4eccd7c"],
  "images/tactical_ops/dead_relay_art/v2/alpha-front.webp": ["A","100644","62422b94a186a9199efe4023e469df148de63595"],
  "images/tactical_ops/dead_relay_art/v2/alpha-left.webp": ["A","100644","ddcbc08c217725e8e86829f33217de9a2bdd62ba"],
  "images/tactical_ops/dead_relay_art/v2/alpha-right.webp": ["A","100644","0862d7e2a9b90250cd34733e7f217b42f86c7b47"],
  "images/tactical_ops/dead_relay_art/v2/alpha-strike.webp": ["A","100644","b1a2ea2e44ef2e59acab5b3e36dd5c77d84dcb6c"],
  "images/tactical_ops/dead_relay_art/v2/bulwark_heavy_impact.webp": ["A","100644","900d0ae5787c97959fa2c1eca58d2d362250f9d3"],
  "images/tactical_ops/dead_relay_art/v2/bulwark-back.webp": ["A","100644","83369718ee5d915a87f1adbeecc46071ba5dbdc5"],
  "images/tactical_ops/dead_relay_art/v2/bulwark-front.webp": ["A","100644","e4dc4bd3408d59e5f62fd64f17708800f9a599a8"],
  "images/tactical_ops/dead_relay_art/v2/bulwark-left.webp": ["A","100644","b51f05ef0c7d8afc50b97af3330d1e1bb49854b4"],
  "images/tactical_ops/dead_relay_art/v2/bulwark-right.webp": ["A","100644","c3f0f63c1356fcc0b4147edc7c519a3e201d5c68"],
  "images/tactical_ops/dead_relay_art/v2/cnc.webp": ["A","100644","9b694d74d7ec38ab8f87b04f0f8aebfe15a918a5"],
  "images/tactical_ops/dead_relay_art/v2/courier_sprint.webp": ["A","100644","e082223995304ae4ce7b6fa5a63808da2509513f"],
  "images/tactical_ops/dead_relay_art/v2/courier-back.webp": ["A","100644","f8e98dcc364aed3a83838bc242294a04a4ee3f29"],
  "images/tactical_ops/dead_relay_art/v2/courier-front.webp": ["A","100644","e9f092e2e0053d0cf79dbe4bcd45909b0bd57536"],
  "images/tactical_ops/dead_relay_art/v2/courier-left.webp": ["A","100644","698a6d5c5008803dcac36e40f23a116264dfe625"],
  "images/tactical_ops/dead_relay_art/v2/courier-right.webp": ["A","100644","66ecc6590171bb97020600096c6e4232f512f4fd"],
  "images/tactical_ops/dead_relay_art/v2/marksman_firing.webp": ["A","100644","acc158aa72e97d1d721bfbd6c1a80171c029caa8"],
  "images/tactical_ops/dead_relay_art/v2/marksman-back.webp": ["A","100644","7f799d019f8b404f13c17ea14b6f88d924ae794a"],
  "images/tactical_ops/dead_relay_art/v2/marksman-front.webp": ["A","100644","a2ed9a1891155a023697a8861a6944fc72f6b757"],
  "images/tactical_ops/dead_relay_art/v2/marksman-left.webp": ["A","100644","18329c7cdec7b2891ecbba542153421e0bc2414b"],
  "images/tactical_ops/dead_relay_art/v2/marksman-right.webp": ["A","100644","8ea1085f793ea9e7625db39d87ea9692a2860279"],
  "images/tactical_ops/dead_relay_art/v2/relay.webp": ["A","100644","60facaac22980df341b77638cfdc14c942ae78a1"],
  "images/tactical_ops/dead_relay_art/v2/shadow.webp": ["A","100644","3929a0ede8beb5af559d5bb39286a51ecb0f8eb0"],
  "index.html": ["M","100644","6e544d19a02bbb70b5dbb274b45d0218368b08c7"],
  "js/boot_loaders.js": ["M","100644","e92093ee49e76584db53861af016fcc93589071a"],
  "js/tactical_ops.js": ["M","100644","ddfb3211c01cee7d8a7448c04d3cbb12250dfeae"],
  "tactical-ops-src/styles.ts": ["M","100644","12ed73030b52f266f3bfd7f74418d255a846d251"],
  "tactical-ops-src/ui/Battle.tsx": ["M","100644","7fb1bd4d24ba6ade40ca7a0daf490b7a06bc1a3a"],
  "tactical-ops-src/ui/combatPresentation/HoundKeyPose.tsx": ["M","100644","e389f4262090f46e474f3c015993eaabcdbe7018"],
  "tactical-ops-src/ui/deadRelayArt.css": ["A","100644","775df0b13957d4ff9b7ef192b001d5a895665707"],
  "tactical-ops-src/ui/deadRelayArt.ts": ["A","100644","c663fb3275f5351e098aaa775217fbfb48829d08"],
  "tactical-ops-src/ui/MotionActor.tsx": ["M","100644","4df76ab4965af644a18ffbe1a6aafa53782dadda"],
  "tactical-ops-src/version.ts": ["M","100644","96a43dbc24b4c9e9b6c8aa8cdda5fa309abe70ba"],
  "tools/final_rc_css_profile.mjs": ["M","100644","4962961c80f269119e0834ef34182b49f6d5a46a"],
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

export function deadRelayArtBlock(hash) {
  assert.match(hash,/^[0-9a-f]{40}$/);
  return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--no-filters','${HELPER}').trim(),expected);
 const {verifyDeadRelayArt}=await import('./verify_tactical_dead_relay_art_provenance.mjs');
 verifyDeadRelayArt(expected);process.exit(0);
}
`;
}

export function verifyDeadRelayArt(expectedHelper) {
  assert.equal(git('rev-parse',BASE+'^{tree}'),TREE,'immutable published #431 tree mismatch');
  git('merge-base','--is-ancestor',BASE,'HEAD');
  const expected=[...Object.entries(PINS).map(([path,[status]])=>status+'\t'+path),
    'A\t'+HELPER,'M\t'+OWNER].sort();
  assert.deepEqual(git('diff','--no-renames','--name-status',BASE,'HEAD','--').split('\n').sort(),
    expected,'unreviewed Dead Relay Art V2 path');
  for (const [path,[,mode,hash]] of Object.entries({...PINS,[HELPER]:['A','100644',expectedHelper]})) {
    entry('HEAD',path,mode,hash);
    workingBlob(path,hash);
  }
  const prior=gitRaw('show',BASE+':'+OWNER);
  assert.equal(prior.split(ANCHOR).length,2,'immutable #431 verifier anchor mismatch');
  const expectedOwner=prior.replace(ANCHOR,deadRelayArtBlock(expectedHelper)+ANCHOR);
  assert.equal(gitRaw('show','HEAD:'+OWNER),expectedOwner,'historical verifier changed beyond exact successor insertion');
  assert.equal(readFileSync(OWNER,'utf8'),expectedOwner,'working verifier differs from exact successor insertion');
  entry('HEAD',OWNER,'100644',git('hash-object','--no-filters',OWNER));
  git('diff','--cached','--exit-code','--no-ext-diff','--ignore-submodules=none','HEAD','--');
  git('diff','--exit-code','--no-ext-diff','--ignore-submodules=none','--');
  const protectedPaths=['index.html','map.json','world-map-v3','tactical-ops-src','js','css',
    'tools','images','assets','.github/workflows','docs',...Object.keys(PINS)];
  assert.equal(git('ls-files','--others','--exclude-standard','--',...protectedPaths),
    '','untracked source, runtime asset, or workflow');
  console.log('PASS exact Dead Relay Art V2 source, assets, workflow and generated artifacts on published immutable #431');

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
