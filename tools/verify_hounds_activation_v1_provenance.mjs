/** Exact HOUNDS worker overlay; run the unchanged historical production proof. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='c9ea63994f7c95a5830d57e54d4f153fbac8c24f';
const TREE='cb2c0ef5998195b20e5b9b9edfbc1fe3e002bc8b';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_hounds_activation_v1_provenance.mjs';
const ANCHOR='/* tools/verify_dead_air_combat_presentation_v1_provenance.mjs */';
const APPROVED={
 ".github/workflows/campaign-authority-p2c.yml": [
  "M",
  "b750efe34165d7c654ee457083f7ec8ef40b7f4e"
 ],
 "docs/TACTICAL_COMBAT_DEPTH_ACTIVATIONS.md": [
  "A",
  "e63c324b73bea4b8bdb77e91543bdf2c64828967"
 ],
 "docs/TACTICAL_COMBAT_DEPTH_HOUNDS_V1.md": [
  "A",
  "12b173e5488e69358474dec16f44b769be63e507"
 ],
 "js/tactical_ops.js": [
  "M",
  "ed9cfbfcd10e93498c42a91cebef89c7bbc50767"
 ],
 "tactical-ops-src/combat/campaignAuthority.ts": [
  "M",
  "fa5c6c42693eafbf32e66e1d908b0e7ab4489545"
 ],
 "tactical-ops-src/combat/intentScheduler.ts": [
  "M",
  "1b530e045a7f67fd06d7e3bca6cb897ffb36d0bf"
 ],
 "tactical-ops-src/combat/recoverAuthority.ts": [
  "M",
  "610415be1746763fb8d0174f5610b86f14ce20e9"
 ],
 "tactical-ops-src/combat/squadCoordination.ts": [
  "A",
  "23e9bc48abee0119c9eeb58b3f9aec0083b2edda"
 ],
 "tools/build_campaign_authority.mjs": [
  "M",
  "19433c7ce6042b6a956dc771bbc0684574b7860d"
 ],
 "tools/hounds-coordination/build-worker.mjs": [
  "A",
  "d5ab5955d42abab198aab22b4e0a2aee15475534"
 ],
 "tools/hounds-coordination/motifs.mjs": [
  "A",
  "1864b17382e0e660c3c66e31f36a65e689926186"
 ],
 "tools/hounds-coordination/worker.ts": [
  "A",
  "65215500070b37fa22bd16fe051842e724bc91ea"
 ],
 "tools/tactical_campaign_authority_v1.ts": [
  "M",
  "acfabc939ff35b2c5700a4fc83a22f4558b69745"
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
 const temp=mkdtempSync(join(tmpdir(),'hounds-activation-v1-history-'));
 const checkout=join(temp,'prior-production');
 try {
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 }finally {
  try{git('worktree','remove','--force',checkout);}finally{rmSync(temp,{recursive:true,force:true});}
 }
 console.log('PASS exact HOUNDS V1 worker overlay and unchanged prior production provenance');
}
