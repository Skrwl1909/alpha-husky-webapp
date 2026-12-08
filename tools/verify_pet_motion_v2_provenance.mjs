/** Verify every Pet Motion overlay blob; run the unchanged approved integration on its base. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const BASE="217ac00b64479dda785a0798784b238a7efb1938", TREE="5193e4c7f2a60046e4240218a4c531e9ce108a8c";
const OWNER="tools/verify_tactical_premium_integration.mjs", HELPER="tools/verify_pet_motion_v2_provenance.mjs", ANCHOR="/* tools/verify_reward_experience_provenance.mjs */";
const approved={
  ".github/workflows/pet-motion-v1.yml": [
    "A",
    "6d26d83f94d965a1918ed5ca494b7f71b19653a5"
  ],
  "css/equipped_v2.css": [
    "M",
    "04fd84499df93bf5ce1cb74e280bfba7ce621fd8"
  ],
  "css/pet_arena.css": [
    "M",
    "9d75f4457bc371d01c97fdc10ccdb9153bdb6162"
  ],
  "docs/PET_MOTION_V1.md": [
    "A",
    "3ad7da1146a70e1737a25123cc2975db5e81d183"
  ],
  "docs/PET_MOTION_V1.sha256": [
    "A",
    "1129ff254148b5c4b2712163e8041f42d3980160"
  ],
  "docs/PET_MOTION_V2.md": [
    "A",
    "e0c6279aead2e1932eaa606d0afa8969a948bf03"
  ],
  "docs/PET_MOTION_V2.sha256": [
    "A",
    "76b4838a9785d113f892a8be8042169479c1ada6"
  ],
  "docs/PET_MOTION_V21_LOCOMOTION.md": [
    "A",
    "1888b79a3dc6e12747a36824f167524b47fd0a95"
  ],
  "docs/PET_MOTION_V2_SOURCE.json": [
    "A",
    "62edcbf0319c87b3fa7f8ed56f0781634e429a24"
  ],
  "images/pet_motion/v1/rustypup-1.webp": [
    "A",
    "6f89e5599b900e8f2d8d230d6d6dbff27f13f758"
  ],
  "images/pet_motion/v2/defaultpup-idle-1.webp": [
    "A",
    "17d8f6133017643e6e4b1afca65e233be5ec0ad1"
  ],
  "images/pet_motion/v2/defaultpup-master-1.webp": [
    "A",
    "89ad18ba48c371ef438c14d1ea9d405742b1d26b"
  ],
  "images/pet_motion/v2/icywolf-idle-1.webp": [
    "A",
    "cb9d073d18ad1303c85fa24bb6bd1d91b6ebb150"
  ],
  "images/pet_motion/v2/icywolf-master-1.webp": [
    "A",
    "b037e9beba8ba1b7522abe63e584cf8babdbabfd"
  ],
  "images/pet_motion/v2/rustypup-idle-1.webp": [
    "A",
    "a67d39a946ff8c8c2e596283ba8f9eded64f53aa"
  ],
  "images/pet_motion/v2/rustypup-master-1.webp": [
    "A",
    "7af220aec843a478af25a01c1f4030cdb8b50769"
  ],
  "index.html": [
    "M",
    "5d9092e48310945db3586f708b052baa5880f207"
  ],
  "js/adopt.js": [
    "M",
    "ed9a698dfe4822242c87ca8ac0192f794f4579d2"
  ],
  "js/arena.js": [
    "M",
    "f068da2aa28ca07df28eb02a4419cbbd3fb6f28b"
  ],
  "js/boot_loaders.js": [
    "M",
    "83fc39546e15f2d2203786814a3d8c0f2d9cf752"
  ],
  "js/equipped.js": [
    "M",
    "0301fc23b13734672e71553a482b430bb174b12c"
  ],
  "js/pet_motion_v1.js": [
    "A",
    "a440c4b2ab565a4613866c85071ab9b33c44cc7f"
  ],
  "js/pet_motion_v2.js": [
    "A",
    "692c5b35b1ee488548bf6800d36802eecde92aec"
  ],
  "js/pet_sprite.js": [
    "M",
    "5ed73b0778cf60b04aba948019e52df35e750969"
  ],
  "js/world_exploration_path.js": [
    "M",
    "3e02dfe68049636fefd6d1eb320dec0f4b5d7c24"
  ],
  "tools/export_pet_motion_v2.py": [
    "A",
    "702c4f42c96a083a60cd828bf1c53cca0e177e94"
  ],
  "tools/pet-motion/defaultpup-evolved-v2.json": [
    "A",
    "d3112039fd83c47aa1b9a1bb1ca15138549f9625"
  ],
  "tools/pet-motion/defaultpup-gait-v21.json": [
    "A",
    "828cf26d99a846e560d9ddb7838f74bfd47c769d"
  ],
  "tools/pet-motion/defaultpup-v2.json": [
    "A",
    "296a9317c122a29e68eadee05cd130dfe801bd4f"
  ],
  "tools/pet-motion/icywolf-evolved-v2.json": [
    "A",
    "7da9e50d05a5c43c48fb4091735e919945f46448"
  ],
  "tools/pet-motion/icywolf-pup-v2.json": [
    "A",
    "a582e6d45ad12f63f66a1fe8cebb73597c531380"
  ],
  "tools/pet-motion/rustypup-evolved-v2.json": [
    "A",
    "3215f9c3f963c1c8e721250b365a7382f1c0a7f8"
  ],
  "tools/pet-motion/rustypup-pup-v2.json": [
    "A",
    "3f5cb15b329b53193dac3ff82d536774d0f04299"
  ],
  "tools/pet-motion/rustypup.json": [
    "A",
    "14d20a916d78895c5123db30338d6892de3786a8"
  ],
  "tools/preview_pet_motion.py": [
    "A",
    "f3e80bf358206baacab70b718797aacab0e3e3b9"
  ],
  "tools/preview_pet_motion_v2.py": [
    "A",
    "fe9d936a5cdd396ddea97858083255e5d9ccea04"
  ],
  "tools/produce_defaultpup_gait_v21.py": [
    "A",
    "eb476dcba769a43b101dfafe8af7e95bc1590af7"
  ],
  "tools/produce_pet_motion.py": [
    "A",
    "78f4497c5f7c6505f1f12ae171e46c4150f3ccb1"
  ],
  "tools/produce_pet_motion_v2.py": [
    "A",
    "d387b6506769cda223bdc6981c03e626aa6ffc6e"
  ],
  "tools/verify_defaultpup_walk_map_v21.mjs": [
    "A",
    "a8d184a1756b68dc0320aa9161075e6efb5da9a6"
  ],
  "tools/verify_pet_motion_atlas.py": [
    "A",
    "6d8cfa950649ee7581003b641d72bc678ada2c5f"
  ],
  "tools/verify_pet_motion_integration.mjs": [
    "A",
    "0bd22d5b11d63cc2730cb99372a3244f0b2e197c"
  ],
  "tools/verify_pet_motion_provenance.mjs": [
    "A",
    "81a7e5445495b6e62d61bff6eccc21287bd3ff5d"
  ],
  "tools/verify_pet_motion_v2_atlas.py": [
    "A",
    "266781e6bd7093b5b063072b61b02a89e7b830d2"
  ],
  "tools/verify_pet_motion_v2_browser.mjs": [
    "A",
    "eceed27be8e89d6305481807b3d994e09c625147"
  ],
  "tools/verify_pet_sprite_renderer_browser.mjs": [
    "A",
    "01811ceb4b38c06533d5fecca9ec6ce38842f597"
  ]
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
function block(hash){
 return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyPetMotionV2}=await import('./${HELPER.slice(6)}');
 verifyPetMotionV2(expected);process.exit(0);
}
`;
}
export function verifyPetMotionV2(expectedHelper){
 assert.equal(git('rev-parse',BASE+'^{tree}'),TREE);
 git('merge-base','--is-ancestor',BASE,'HEAD');
 const allowed={...approved,[HELPER]:['A',expectedHelper]};
 const files=[...Object.entries(allowed).map(([p,[s]])=>s+'\t'+p),'M\t'+OWNER].sort();
 assert.deepEqual(git('diff','--name-status','--no-renames',BASE,'HEAD').split('\n').sort(),files);
 for(const [path,[,sha]] of Object.entries(allowed)){
  assert.equal(git('rev-parse','HEAD:'+path),sha,path);
  assert.equal(git('hash-object','--path='+path,path),sha,path);
 }
 const history=git('show',BASE+':'+OWNER);
 assert.equal(history.split(ANCHOR).length,2);
 const dispatch=history.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git('show','HEAD:'+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,'utf8').trim(),dispatch);
 git('diff','--exit-code','HEAD','--');
 assert.equal(git('ls-files','--others','--exclude-standard','--','index.html','map.json',
   'tactical-ops-src','js','css','tools','images','assets','.github/workflows','docs'),'');
 const folder=mkdtempSync(join(tmpdir(),'pet-motion-v2-history-'));
 const checkout=join(folder,'base');
 try {
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 } finally {
  try {git('worktree','remove','--force',checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log('PASS exact Pet Motion V2 overlay + unchanged Reward Experience release history');
}
