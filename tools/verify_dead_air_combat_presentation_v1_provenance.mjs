/** Exact Dead Air Staged visual overlay; re-run the unchanged production proof. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='3ce5ae33b743b29268898016f72e260bf1809848';
const TREE='e2e1d120f2c60ab63d7e8aec2b2a4fdaa4e26007';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_dead_air_combat_presentation_v1_provenance.mjs';
const ANCHOR='/* tools/verify_tactical_default_scale_provenance.mjs */';
const APPROVED={
 ".github/workflows/tactical-combat-motion-v2.yml": [
  "M",
  "b4510cdbf76f2090fbe165ec6324039b7016b737"
 ],
 "js/boot_loaders.js": [
  "M",
  "0c08337939ee5b00469140a39ddd1adf7f918cff"
 ],
 "js/tactical_ops.js": [
  "M",
  "d50a8693148a2c292a189690dd134dee303a8125"
 ],
 "tactical-ops-src/host/production-entry.ts": [
  "M",
  "f9704b59426392712e604e9afdad9c6ba8a90b41"
 ],
 "tactical-ops-src/ui/Battle.tsx": [
  "M",
  "4ba4ba9969c4656678363bb04952a7a40ed8e792"
 ],
 "tactical-ops-src/ui/combatPresentation/DeadAirFeel.tsx": [
  "A",
  "0b08a489095bf6b49c044cf7ccc56aa645420df3"
 ],
 "tactical-ops-src/ui/combatPresentation/deadAirFeel.css": [
  "A",
  "69df960e9889b946dd38a401172c22e5d8f7040d"
 ],
 "tactical-ops-src/version.ts": [
  "M",
  "ce11a35c4fbc3a603e51fd70f65afce56e47f179"
 ],
 "tools/combat_presentation_qa/verify_ab.mjs": [
  "M",
  "eebd6c7ecb03d8381bdaa22de046c1c0a12f4598"
 ],
 "tools/final_rc_css_profile.mjs": [
  "M",
  "c67be3127db38049c9553cc011dd7952ef79361a"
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
 const temp=mkdtempSync(join(tmpdir(),'dead-air-combat-v1-history-'));
 const checkout=join(temp,'prior-production');
 try {
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 }finally {
  try{git('worktree','remove','--force',checkout);}finally{rmSync(temp,{recursive:true,force:true});}
 }
 console.log('PASS exact Dead Air Staged V1 visual overlay and unchanged prior production provenance');
}
