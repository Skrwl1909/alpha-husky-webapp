/** Seal the regional runtime and preserve all historical provenance gates. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const BASE="b9de087d4b789ee098386cc9d531202d2b554832",TREE="4a34375e9a5df75dafc9f64580dd77e7007b8b9b";
const HELPER="tools/verify_unified_continuous_world_provenance.mjs",OWNER="tools/verify_tactical_premium_integration.mjs",ANCHOR="/* tools/verify_icy_wolf_motion_rc_provenance.mjs */";
const pins={
  ".github/workflows/first-session-closure-v1.yml": [
    "M",
    "a7c2f91f72bfb8951db0cc37fb051ee80a1b8ce4"
  ],
  "docs/world-map-v3-unified-regions.sha256": [
    "A",
    "90e74eeeac8e9b2e743bd5de8bf54ec7dfcef787"
  ],
  "index.html": [
    "M",
    "ac2f59807ea3c42787fc9dc27549b8efbf8fc90d"
  ],
  "js/map_sections_v2.js": [
    "M",
    "8cdf7ea5179fd3a7229596c5e4a5543c2f6695ba"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/motion-day.webp": [
    "A",
    "8e985de7d7691dee7fffd1bcfaaf9e09fd511519"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/motion-night.webp": [
    "A",
    "03e52f07a327ae3591e29740599107558370ce76"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/motion.json": [
    "A",
    "9d50e8b2cceab1a98afa0e2b5cf1d2def3058720"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-010.webp": [
    "A",
    "46a9138c713da6287fdab30797e5092bac39dfbf"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-025.webp": [
    "A",
    "a480e36c67616d531c30a4ef233fc5c71361969e"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-040.webp": [
    "A",
    "42517a7a3e86fba4556746830c17a0c7d3307bca"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-055.webp": [
    "A",
    "9585411f83441345897274f4f86f25da50e5b602"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-070.webp": [
    "A",
    "7b0d602dc243c5c7aeeb9a700b4e15bb2a73cd47"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-085.webp": [
    "A",
    "f236607e193881eb67e0751fdc5d5573cdb64204"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-100.webp": [
    "A",
    "2b4779cc7b0731c271293fdcdbf98e68458772d1"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-115.webp": [
    "A",
    "16ccf9f93667ebb9fcf46322e73304b2ee016fad"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-130.webp": [
    "A",
    "0759304676449c3fd680d9c776a77e8c89bc9a60"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-145.webp": [
    "A",
    "afdba98a5699866b99b5026a812cc88dd66c8ac0"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-160.webp": [
    "A",
    "1f7d84f6eb76406177e60b018b350619432fc9dc"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-175.webp": [
    "A",
    "e30f65c7db00771ff252a8d7a07a40a20e245c92"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-190.webp": [
    "A",
    "eacb3567b53a354c8f982ffc83dd928ee78717f5"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-205.webp": [
    "A",
    "fb6adee09877527c2d8b1b91298452a134543b03"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-220.webp": [
    "A",
    "3150429273ce1e18ce28463b7cdd3ddbef5a8faf"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-235.webp": [
    "A",
    "a715e0d51409e74903f2b17b0744e7d8a4b1f150"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-250.webp": [
    "A",
    "2baa60068f06abbce3dbb3350db882333da65af3"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-265.webp": [
    "A",
    "8b8cd2e7726e91b3e8af2f3e6770a870b479189b"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-280.webp": [
    "A",
    "2d364af76ffaae5d2d5b61204670af6e36a583cf"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-295.webp": [
    "A",
    "8247269f4b6a811a84a83cc01484b128ef8b0ab9"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-310.webp": [
    "A",
    "675a5df3592e941e7d88b0ace2337c19b6a0ac8d"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-325.webp": [
    "A",
    "689ceff66295925ce61e01bd881086a465709264"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-340.webp": [
    "A",
    "30ad49d3e24ec035f2ee92f2e8bca7c123404a9d"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/night-355.webp": [
    "A",
    "be3d4a725d33eec93f940f54a792eb6c0d26b3db"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-010.webp": [
    "A",
    "87e8db67fd036ede84047001c241cc877ee434c6"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-025.webp": [
    "A",
    "d41b38c46a9684cf242deda642d42fd16d36a6a6"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-040.webp": [
    "A",
    "8c3fe227fbbe6ac3bc0b43494d2b5ff4e6b23578"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-055.webp": [
    "A",
    "e2a07b150c52ed215e6028fc867ca4f270b8a43c"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-070.webp": [
    "A",
    "cf158270f2ac1a68e2cf403bb60f6cc8a01d5735"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-085.webp": [
    "A",
    "251e245d28befef34398aa1c88abc88d20a49fbf"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-100.webp": [
    "A",
    "9fa13d8acb701be4a02bb5cdde0df4155bf5baf0"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-115.webp": [
    "A",
    "a5ba3a7b27f1b1466b5ae99c6a56236982df257c"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-130.webp": [
    "A",
    "61e93d2ed487a1bc1cdb11c094e7a5164a5990c1"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-145.webp": [
    "A",
    "482e5f20ec029bde50f45f43c5c9949c2a4d397f"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-160.webp": [
    "A",
    "acb475d8172e735a0d4d83125031d8ff0d63ac75"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-175.webp": [
    "A",
    "1944cbf17ceef60e7c22b7249b94e09a6be0990a"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-190.webp": [
    "A",
    "fce225db090ff15ee2507eecea39185b3a8a912e"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-205.webp": [
    "A",
    "a016f65b2a7df5bf563a2dae9d99cec632bba3e0"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-220.webp": [
    "A",
    "db8a751d687ee632df7f3b861696b168631f2a24"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-235.webp": [
    "A",
    "64eb54c0f0b9f31b21c8258503d3ed4cf195cc36"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-250.webp": [
    "A",
    "6d47fab16981cff3d2215c2dbdb2b4d060848c13"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-265.webp": [
    "A",
    "48511168c7e88792af7eb2943a6d011816bb243b"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-280.webp": [
    "A",
    "d9129e9acd2972169836be544ebffc5e74e60348"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-295.webp": [
    "A",
    "1bafa3579ed468634cca1c51a66615b80cb87177"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-310.webp": [
    "A",
    "dfb47f5b630fc52c4686464161348706da5a2921"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-325.webp": [
    "A",
    "f2622ec34ce205743b127e225e2a5428b630bd47"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-340.webp": [
    "A",
    "2d42ac8f19688678c5cf96afd08a3d950fe41728"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/view-355.webp": [
    "A",
    "cd88426780ef09380c939cceb4a6bd1440776ff5"
  ],
  "world-map-v3/24v-rc1/assets/blackglass-continuous-v1/views.json": [
    "A",
    "aac9d5763503d0de8b2969d648c4e479656efe97"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/motion-day.webp": [
    "A",
    "4a79f406d32c5a2df42ea28b4f379faf308e5c1a"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/motion-night.webp": [
    "A",
    "a9f433b07470f9a46e71b4bc681cad06fce13eb3"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/motion.json": [
    "A",
    "9d50e8b2cceab1a98afa0e2b5cf1d2def3058720"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-010.webp": [
    "A",
    "67f0df12707935438fcdf02c1f048f204f7e1126"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-025.webp": [
    "A",
    "426853553a60df39a3f51cf5d11c117fac7a7f47"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-040.webp": [
    "A",
    "d0f466d3d7831bf8ee36bc2e8ee11c73c55da7d0"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-055.webp": [
    "A",
    "c15747434b9d850c7758b080001b69f5a62fe90e"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-070.webp": [
    "A",
    "fac44555df3b239bd0d210589d89186b054be371"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-085.webp": [
    "A",
    "6912e7b64f53602b898d2d801e89ac508c4e316e"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-100.webp": [
    "A",
    "09e5bc6911e503ff306ed1723b88988e1ccce183"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-115.webp": [
    "A",
    "0d459ae05f590214c8eb470f5347b835425d1585"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-130.webp": [
    "A",
    "2154b6d6c15f34aea7107dd83fd80a8e98deecec"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-145.webp": [
    "A",
    "514953bc3e7a6490f1279cccda0dab018e6e3355"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-160.webp": [
    "A",
    "6bbd647ac7d9d60f44d97f90797cc4d6653434f7"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-175.webp": [
    "A",
    "a121ccc72e99b49f5a12e067a395ea84694f89e6"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-190.webp": [
    "A",
    "fb01c0745d4643efec8624f9f90e12bc5fc7e3e9"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-205.webp": [
    "A",
    "ba1e8bbf2940245a3c42e0852d6bd9edd28008fc"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-220.webp": [
    "A",
    "7e13d5c815c802549e7ef0ce54a85b49f4c03a39"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-235.webp": [
    "A",
    "404ec2e3bf911097981dc436607bd6e2bb2d5b77"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-250.webp": [
    "A",
    "4d6024d371585ae4dfd05a2ecbf37f9b6285299f"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-265.webp": [
    "A",
    "2379b85871c233a98d9b8e8996ceaa4015b925a4"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-280.webp": [
    "A",
    "39795a103e8c9ee6cc2d39cca28587cb41483fa6"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-295.webp": [
    "A",
    "d0c263d6f30edba877ef9e73502833c07ebf4f1d"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-310.webp": [
    "A",
    "f4967b29e2f4e18ff37ce9b06cb4586b6ef6bb46"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-325.webp": [
    "A",
    "9bc3789613fadb1a9178711a121b2be1320aca11"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-340.webp": [
    "A",
    "80e3348e31e9f4528bd6b4ccecd05cfd15e14366"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/night-355.webp": [
    "A",
    "a5e9b19b1c8a16c20240bea24502706180b2ac6e"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-010.webp": [
    "A",
    "5478344d2551a0bf59c57a8a317a6e94772c8ad7"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-025.webp": [
    "A",
    "f38826565886e61c0505e0fbc6e57691d22e3739"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-040.webp": [
    "A",
    "67c89ac926e0622b32a4991e4c3c481376d983c1"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-055.webp": [
    "A",
    "473c39ff72530c8bdb51d00a8ff1e5fbafb0ef31"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-070.webp": [
    "A",
    "6704fe1a536c30e1cc9b83adf181fdbe7d38aaca"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-085.webp": [
    "A",
    "9b53d0cf39e06eb2cbf417a0f65dd527df4461a7"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-100.webp": [
    "A",
    "01b551b64228149f804d7a9b4e0688482802cb8f"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-115.webp": [
    "A",
    "9a8fdb2d02b1d56a3ff3254db88cb228f1d773a1"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-130.webp": [
    "A",
    "bd75961c32e57c45880175c262314cfd641371b6"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-145.webp": [
    "A",
    "a7bcb7b18ec46874330e668abe108ff770db413a"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-160.webp": [
    "A",
    "fefc467343e68ef3c0d1f64717a5a7c623c052be"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-175.webp": [
    "A",
    "afd016e815706b29c31ca4de4a1f08491bf78165"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-190.webp": [
    "A",
    "bf9e845030fed800865eab18751428a452e7776d"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-205.webp": [
    "A",
    "6ef79e4e263174b8baa3383cdb846e62ae79f8a4"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-220.webp": [
    "A",
    "533a702d3469baffc69ba784785b7e3258329168"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-235.webp": [
    "A",
    "8ebaf51c98f8a92c155e42ebb9c57fc9074f3c5c"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-250.webp": [
    "A",
    "95fc648d4ae1b90d0884adab45dcacd0ba9a0904"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-265.webp": [
    "A",
    "b22dc2c966a89601bbc84710e609638f9c6edabd"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-280.webp": [
    "A",
    "b73c9749da3f426f36c6809f8984a08c1a9d8136"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-295.webp": [
    "A",
    "199b87819c4047e43ae684c269792f24035efed2"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-310.webp": [
    "A",
    "b87dd2a353efca58e6bc307f0bfa544fdde4c2f7"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-325.webp": [
    "A",
    "ab96309b63ed63717c8bfd72e8c7fb2e013da5d3"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-340.webp": [
    "A",
    "5d96f22f485f4ba4c1be0298aabe833466168484"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/view-355.webp": [
    "A",
    "a4925f02ace83ebf10dd9c80dafbf9c1104edf58"
  ],
  "world-map-v3/24v-rc1/assets/iron-march-continuous-v1/views.json": [
    "A",
    "de11502a1a5418fa07413671658d00e98844ea80"
  ],
  "world-map-v3/24v-rc1/index.html": [
    "M",
    "c3b50917128911762e4463ef6b5739a2bbb63a84"
  ],
  "world-map-v3/24v-rc1/js/game-host.js": [
    "M",
    "2f0cd19593636740af9fbbb317c71a0a2edacb89"
  ],
  "world-map-v3/24v-rc1/js/main.js": [
    "M",
    "3045d07345ac615c6a88eff9b560762fe4fb3e22"
  ]
};
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyUnifiedContinuousWorld}=await import('./${HELPER.slice(6)}');
 verifyUnifiedContinuousWorld(expected);process.exit(0);
}
`;}
export function verifyUnifiedScope(helper){
 assert.equal(git('rev-parse',BASE+'^{tree}'),TREE);
 git('merge-base','--is-ancestor',BASE,'HEAD');
 const expected={...pins,[HELPER]:['A',helper]};
 const names=[...Object.entries(expected).map(([path,[status]])=>status+'\t'+path),'M\t'+OWNER].sort();
 assert.deepEqual(git('diff','--name-status','--no-renames',BASE,'HEAD').split('\n').sort(),names);
 for(const [path,[,sha]] of Object.entries(expected)){
  assert.equal(git('rev-parse','HEAD:'+path),sha,path);
  assert.equal(git('hash-object','--path='+path,path),sha,path);
 }
 const prior=git('show',BASE+':'+OWNER);
 assert.equal(prior.split(ANCHOR).length,2);
 const dispatch=prior.replace(ANCHOR,block(helper)+ANCHOR);
 assert.equal(git('show','HEAD:'+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,'utf8').trim(),dispatch);
 git('diff','--exit-code','HEAD','--');
 assert.equal(git('ls-files','--others','--exclude-standard','--','index.html','map.json','world-map-v3','tactical-ops-src','js','css','tools','images','assets','.github/workflows','docs'),'');
}
export function verifyUnifiedContinuousWorld(helper){
 verifyUnifiedScope(helper);
 const folder=mkdtempSync(join(tmpdir(),'unified-regions-history-')),checkout=join(folder,'base');
 try {
  git('worktree','add','--detach',checkout,BASE);
  execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:'inherit'});
 } finally {
  try{git('worktree','remove','--force',checkout);}finally{rmSync(folder,{recursive:true,force:true});}
 }
 console.log('PASS exact Unified Continuous World scope and unchanged historical chain');
}
