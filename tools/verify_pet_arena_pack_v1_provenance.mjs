/** Validate the reviewed Pet Arena delta and rerun the exact released Core proof. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const BASE='63218d7af81b6b740e33674a546bda736951d176';
const TREE='9c01102bfee49655337b403190939473b8af1deb';
const OWNER='tools/verify_tactical_premium_integration.mjs';
const HELPER='tools/verify_pet_arena_pack_v1_provenance.mjs';
const ANCHOR='/* tools/verify_core_gameplay_v1_provenance.mjs */';
const APPROVED={
 ".github/workflows/pet-arena-pack-progression.yml": [
  "A",
  "cf7bc8578e2770659a93251e21eca649202ca269"
 ],
 "css/pet_arena.css": [
  "A",
  "041614c594b1eb0cdae4401a5158704e5aeb2151"
 ],
 "docs/PET_ARENA_ART_V1.sha256": [
  "A",
  "d9f220209b862dd03019995736902d7aff506130"
 ],
 "docs/PET_ARENA_PACK_PROGRESSION_V1.md": [
  "A",
  "090e3ef56762c9b9d46f5ff37d13188ffc6d859a"
 ],
 "images/pet_arena/v1/archetypes/feral.webp": [
  "A",
  "dbb7bd4da50d2650155aecc79eef51d364085c44"
 ],
 "images/pet_arena/v1/archetypes/mystic.webp": [
  "A",
  "325aaef24bd119a1b23a9efea6bedddf7c749bd3"
 ],
 "images/pet_arena/v1/archetypes/trickster.webp": [
  "A",
  "f81e2c90e32887fa1802afdbd895fbe180a6c653"
 ],
 "images/pet_arena/v1/arena/frostbound-ring.webp": [
  "A",
  "432d0a55e9c7d224dc6f6b1266c7ed910c5758b3"
 ],
 "images/pet_arena/v1/passives/backstab.webp": [
  "A",
  "ae85644e6cdaf82cc0bdf1e03af0b1c20b2ea371"
 ],
 "images/pet_arena/v1/passives/blood_rage.webp": [
  "A",
  "c006c77cce8b62729932b24ea1358079ca72454d"
 ],
 "images/pet_arena/v1/passives/glitch_burst.webp": [
  "A",
  "c30b7a7560f42a4cb09d5f6b6481493f00fe1633"
 ],
 "images/pet_arena/v1/passives/iron_fur.webp": [
  "A",
  "fabb4f406d0f85853f6947659ec0a3f71cd741c8"
 ],
 "images/pet_arena/v1/passives/phantom_step.webp": [
  "A",
  "9cddf0c72cac4b207a4ea00420aab72f692f934f"
 ],
 "images/pet_arena/v1/passives/savage_execute.webp": [
  "A",
  "c89de49956e9ad00dc3f00565820c267ad7d7e6b"
 ],
 "images/pet_arena/v1/passives/soul_drain.webp": [
  "A",
  "7482657649fb8d67baf0ddbeb15b360d37c7f2fd"
 ],
 "images/pet_arena/v1/passives/venom_fang.webp": [
  "A",
  "9eb7df257ec59bb8a19d627cfbaaaa787519677d"
 ],
 "images/pet_arena/v1/passives/void_howl.webp": [
  "A",
  "bcc5b2954c3ccb2c82d1a067e6402b2ef94398ba"
 ],
 "index.html": [
  "M",
  "1ceb04210096958597dcf35124a749a5109e21af"
 ],
 "js/arena.js": [
  "M",
  "6ebacb4641d18bc64fb2ddbf23bece7d86aec437"
 ],
 "js/boot_loaders.js": [
  "M",
  "36782fb8d0a9c3e0ca535665c57eecfaca4118b5"
 ],
 "js/mypets.js": [
  "M",
  "823dd81cf9ef8154806e6f7ba22568534892e89a"
 ],
 "js/tactical_ops.js": [
  "M",
  "6053bc5cdaa877684bcb76246ec963bf940000b2"
 ],
 "tactical-ops-src/host/bootstrap.ts": [
  "M",
  "3c3b54c2ae8459a9401a35244d24870ca58c5063"
 ],
 "tactical-ops-src/host/bridge.ts": [
  "M",
  "ddfbac5ee66bf5ae00ef5cd42790654925de3966"
 ],
 "tactical-ops-src/ui/App.tsx": [
  "M",
  "1f5adb71e8af10e0605edd91b526abace9adc33a"
 ],
 "tactical-ops-src/version.ts": [
  "M",
  "bd81df6353950d518ea78d6dcd92857efbd5019e"
 ],
 "tools/verify_pet_arena_browser.mjs": [
  "A",
  "7d2e004ef05a39a3d305724dfadbf4d6796213de"
 ],
 "tools/verify_pet_arena_war_table_browser.mjs": [
  "A",
  "f53b7811342a17dec2eba2e55cc5eff854627953"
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
   'tactical-ops-src','js','css','tools','images','assets','.github/workflows','docs'),'');
 const temp=mkdtempSync(join(tmpdir(),'pet-pack-v1-history-'));
 const checkout=join(temp,'released-core');
 try {
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 }finally {
  try{git('worktree','remove','--force',checkout);}finally{rmSync(temp,{recursive:true,force:true});}
 }
 console.log('PASS exact Pet Arena and Pack Progression overlay; previous released Tactical proof rerun');
}
