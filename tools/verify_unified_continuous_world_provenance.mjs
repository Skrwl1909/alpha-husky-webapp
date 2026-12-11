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
    "7212109c6f3146b0aac00476cceaecffa0347f58"
  ],
  "docs/world-map-v3-unified-regions.sha256": [
    "A",
    "4aa03a62e533462a5d8945a0e66b0365a665f2c1"
  ],
  "index.html": [
    "M",
    "0c7342db4e629bc35178c776ea6800e5094ee9b6"
  ],
  "js/map_sections_v2.js": [
    "M",
    "5ba2529583988587af84bdac39f0cd80ee9edd6b"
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
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/motion-day.webp": [
    "A",
    "05c4e49616a5943122c438351f886e5692fec53d"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/motion-night.webp": [
    "A",
    "d9a6ff6c56a73b562e516587efbd3074e68bcd6f"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/motion.json": [
    "A",
    "9d50e8b2cceab1a98afa0e2b5cf1d2def3058720"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-010.webp": [
    "A",
    "e55b3061fa07b26d9618c42b7678c4f04943c285"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-025.webp": [
    "A",
    "a2084016d1bb681e17527b4c9e91e8a7e7756a60"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-040.webp": [
    "A",
    "700653a38a0eed57cb65e56c6f44d4a912533843"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-055.webp": [
    "A",
    "19ff7fbeb0e5a77f6a3e2d27bd4fff2278a67cd6"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-070.webp": [
    "A",
    "9d4dca224b28066061eeb2bc9311e0385084c681"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-085.webp": [
    "A",
    "2d0e3ae085061f69c37b4189695ae84e5f228c31"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-100.webp": [
    "A",
    "51cb7e9372d3c13b2c187b5cbbaa037e79d07f32"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-115.webp": [
    "A",
    "708587facfe706dd1bdf367862db9cc516a8b2bb"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-130.webp": [
    "A",
    "5bd2230444c5fc556e864f403c9c23082b4e7f2e"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-145.webp": [
    "A",
    "de6ea949fd6f9da8d45d570e87ecb0a6a23dc8ea"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-160.webp": [
    "A",
    "7241429189718044f7327f21dd629799936bfda1"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-175.webp": [
    "A",
    "d72b95fe4fc4df62b886757abcc17a04ef01918f"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-190.webp": [
    "A",
    "32a5cbd14c1b3001cf1fab3cfa5aea73c2beca2a"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-205.webp": [
    "A",
    "8fdcd8e6afcb3ef9853680bf9cfbb524475fee18"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-220.webp": [
    "A",
    "34f9df83500387e5b9d4bbe9cc67ef6d6b38bc20"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-235.webp": [
    "A",
    "28ce2ad7417b1fdb97b8f4aea722bdefa6673252"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-250.webp": [
    "A",
    "4f9e5c2fe7a03ea4a45906341f44e0bb138b2a1a"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-265.webp": [
    "A",
    "eba0a924815456dbd8696936deba0fff9e9b8973"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-280.webp": [
    "A",
    "705ad68d62486aee98ce1b9dccaca69f961c4f43"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-295.webp": [
    "A",
    "f1ef01bf48861f8f44cc66d6dc019622e4d4f5df"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-310.webp": [
    "A",
    "5a29466d7f01a13b1cc4fd5acf90f1f28e749e05"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-325.webp": [
    "A",
    "990ddc766ef1660004cc230a298301e534b353fc"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-340.webp": [
    "A",
    "359155f0cd8cd303b466b06cdd2a217249a89889"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/night-355.webp": [
    "A",
    "405058fdebf03c730aab683b462fa77f72ec8b8f"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-010.webp": [
    "A",
    "d31daea851bf82001571d86bcb95d4125ba97a35"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-025.webp": [
    "A",
    "f8d2c5523abe515a3cfb6e1426c8cb1548e75f2c"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-040.webp": [
    "A",
    "d1eb1a4994075342f373e422af1ab9ee86636b03"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-055.webp": [
    "A",
    "022bd0c937956ec8c0e99628ee3183b65514dd25"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-070.webp": [
    "A",
    "2edb0cb0efcde4ca9ccbc84b351cfd57665c8c71"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-085.webp": [
    "A",
    "7b16118e853fc55d5de1d6b098060321a5970256"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-100.webp": [
    "A",
    "7a203e38b4e638fa0f27c9d1ad7e5b94eaca6f33"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-115.webp": [
    "A",
    "0bacbc8731093ec53ee8b402093465cd840b3d57"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-130.webp": [
    "A",
    "df1e952dfa98772fe5c6bff6b1f9b03814194ad4"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-145.webp": [
    "A",
    "bff6b52b846ef847c6b4a45fc8fdc22127839b43"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-160.webp": [
    "A",
    "eb95856f90c94efdfe5478aabaca9c5c2637e297"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-175.webp": [
    "A",
    "3c468cb3f784c6a9e0067f4712a52c5bf86a0a4d"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-190.webp": [
    "A",
    "72481b3d78a948e4bb011dd07cc49a7ddbc0c2b6"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-205.webp": [
    "A",
    "11ad7ca0c404f78a592e1f808b6c43902bfe9841"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-220.webp": [
    "A",
    "9ed2009cef3741bc5cd753dab1ee59410ab0e4a2"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-235.webp": [
    "A",
    "635d171052ab2b6f2467a5a9fc957fee42fed1aa"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-250.webp": [
    "A",
    "27a6f581f1a44184d36794158a724129749c573c"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-265.webp": [
    "A",
    "e4114ecfaa81b97a5b775a2e1266b4c754951e49"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-280.webp": [
    "A",
    "814d86dffb521679158e13995466fffba05f4677"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-295.webp": [
    "A",
    "976342f2f1e2337afe742ef22cecd8a3fca1e97f"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-310.webp": [
    "A",
    "8dde86e096f67c4c2a42c51d13e5eb6cd0e9d99f"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-325.webp": [
    "A",
    "6e5d4f885f64cb0e038d8deab92c41f82610de73"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-340.webp": [
    "A",
    "e2575d66d5664c31c548f2d7bf466c7c10e45dde"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/view-355.webp": [
    "A",
    "99549dda2f4fa5408eadccecbec5824eec6459f7"
  ],
  "world-map-v3/24v-rc1/assets/locked-horizons-continuous-v1/views.json": [
    "A",
    "01f5fca41247815fa7ec61847da636eb8a849c91"
  ],
  "world-map-v3/24v-rc1/index.html": [
    "M",
    "c6db34344070c099047d3f18395bc9003197e3e1"
  ],
  "world-map-v3/24v-rc1/js/game-host.js": [
    "M",
    "3c6255d507a0925583114da1404d494c1c367b92"
  ],
  "world-map-v3/24v-rc1/js/main.js": [
    "M",
    "f8e25cf8af96597dc25a6c9e37f42a43af93d182"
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
