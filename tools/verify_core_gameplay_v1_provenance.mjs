/** Exact Core Gameplay overlay; run the unchanged historical production proof. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='568268071903fac1a49296b70c2f82f34482c7e6';
const TREE='6a7e742367b04d41910e74321a21a37b4ad0650b';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_core_gameplay_v1_provenance.mjs';
const ANCHOR='/* tools/verify_hounds_activation_v1_provenance.mjs */';
const APPROVED={
 ".github/workflows/campaign-authority-p2c.yml": [
  "M",
  "32b1b1947d6d3d554e212db4998890028a9b1d07"
 ],
 ".github/workflows/tactical-core-gameplay-v1.yml": [
  "A",
  "09a08a26d386deefbaf85cd647d469972ada3719"
 ],
 "docs/TACTICAL_CORE_GAMEPLAY_V1.md": [
  "A",
  "1c9f03cbddc62f40133ffcbb7132c12c7fda9369"
 ],
 "js/boot_loaders.js": [
  "M",
  "c3bcf830656c5bdf4ac25f3709780aefb48cfe95"
 ],
 "js/tactical_ops.js": [
  "M",
  "0cf80725cce763fcc73a3df08ce7458f5c206e3d"
 ],
 "tactical-ops-src/combat/campaignAuthority.ts": [
  "M",
  "513c50dfe525160ff3e5e5d31244ce297a3e26fb"
 ],
 "tactical-ops-src/combat/coreGameplayPolicy.ts": [
  "A",
  "4df0bb6854b2b8419ec01e80d2d90d22ffcb882f"
 ],
 "tactical-ops-src/combat/houndsCadence.ts": [
  "A",
  "476b1aadcebe4a84e7a6022dd0d845fc881700e1"
 ],
 "tactical-ops-src/combat/recoverAuthority.ts": [
  "M",
  "88e6b5a0d23a43b8917c4b77f2c0dd0f4e3d1c97"
 ],
 "tactical-ops-src/data/packMastery.ts": [
  "M",
  "3dac108035db6ad4019c33b7a4e4d69e73d9032c"
 ],
 "tactical-ops-src/data/skills.ts": [
  "M",
  "e9bf85c856451416ed20ba7188a5510fe2920f82"
 ],
 "tactical-ops-src/data/tacticalPetArchetypes.ts": [
  "A",
  "7735accb25504b94456f81b82605ad3bd1c9c0b1"
 ],
 "tactical-ops-src/host/foundationProgression.ts": [
  "M",
  "8be8cfbbbdbf3794230602d49418068b55c55ad9"
 ],
 "tactical-ops-src/ui/returnPurpose.ts": [
  "M",
  "bd484ad1e2a03f68ca9fcdb8ebdcdb2b8a63aae8"
 ],
 "tactical-ops-src/version.ts": [
  "M",
  "d1597401c8e0091897fd0a0cd1ccb841229c64a6"
 ],
 "tools/core-consolidation/authority-worker.ts": [
  "A",
  "7455fb5b46ccfd00289ef1cb62bbd00a77ec1426"
 ],
 "tools/core-consolidation/build-worker.mjs": [
  "A",
  "4fe619e6c253e11d6eec51d9773f4446662da307"
 ],
 "tools/core-consolidation/fixtures.ts": [
  "A",
  "72c6b1ecdad989e76c93d19d79cf18ec65e052e7"
 ],
 "tools/core-consolidation/matrix.mjs": [
  "A",
  "0f181beb1a2d07c3948685c4d8129bf055653404"
 ],
 "tools/core-consolidation/profiles.json": [
  "A",
  "fbf1efb571230d7002fb4bda18171efba868f17a"
 ],
 "tools/core-consolidation/worker-parity.mjs": [
  "A",
  "dd7231e814cc396081b9f868ec36daea8459905f"
 ]
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();

export function dispatchBlock(hash) {
 return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyCandidate}=await import('./${HELPER.slice(6)}');
 verifyCandidate(expected);process.exit(0);
}
`;
}

export function verifyCandidate(expectedHelper) {
 assert.equal(git('rev-parse',BASE+'^{tree}'),TREE);
 git('merge-base','--is-ancestor',BASE,'HEAD');
 const expected=[...Object.entries(APPROVED).map(([path,[kind]])=>kind+'\t'+path),'A\t'+HELPER,'M\t'+OWNER].sort();
 assert.deepEqual(git('diff','--name-status','--no-renames',BASE,'HEAD').split('\n').sort(),expected);
 for(const [path,[,sha]] of [...Object.entries(APPROVED),[HELPER,['A',expectedHelper]]]){
  assert.equal(git('rev-parse','HEAD:'+path),sha,path);
  assert.equal(git('hash-object','--path='+path,path),sha,path);
 }
 const original=git('show',BASE+':'+OWNER);
 assert.equal(original.split(ANCHOR).length,2);
 const exact=original.replace(ANCHOR,dispatchBlock(expectedHelper)+ANCHOR);
 assert.equal(git('show','HEAD:'+OWNER),exact);
 assert.equal(readFileSync(OWNER,'utf8').trim(),exact);
 git('diff','--exit-code','HEAD','--');
 assert.equal(git('ls-files','--others','--exclude-standard','--','index.html','map.json',
  'tactical-ops-src','js','css','tools','images/tactical_ops','assets','.github/workflows','docs'),'');
 const temp=mkdtempSync(join(tmpdir(),'core-gameplay-v1-history-'));
 const checkout=join(temp,'prior-production');
 try {
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 }finally {
  try{git('worktree','remove','--force',checkout);}finally{rmSync(temp,{recursive:true,force:true});}
 }
 console.log('PASS exact Core Gameplay V1 overlay and unchanged prior production provenance');
}
