/** Keep the historical Equipment and Frostbound release chain intact. */
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
const BASE="d942601533cd5163ec4ecbf7a7c3c414f5bcd42b",TREE="00e27e6624d0168227f7ea7cdfc8fc68140f36bd";
const HELPER="tools/verify_continuous_citadel_provenance.mjs",OWNER="tools/verify_tactical_premium_integration.mjs",ANCHOR="/* tools/verify_frostbound_current_main_provenance.mjs */";
const pinned={
  ".github/workflows/first-session-closure-v1.yml": [
    "M",
    "10c484058c05b0700126639b404e4f695986f0ca"
  ],
  "docs/world-map-v3-continuous-citadel.md": [
    "A",
    "e5995c998dfa70999e8f667dd88a78f066f5d6e0"
  ],
  "docs/world-map-v3-continuous-citadel.sha256": [
    "A",
    "3153e68de783772978e0a79d611fca1a9e35c16a"
  ],
  "index.html": [
    "M",
    "9d2f3d3b2f830406385623d5bd48ff8454fdc1a2"
  ],
  "js/map_sections_v2.js": [
    "M",
    "66ceab3ce4ce1ccacb19bbaefb9545bdda759912"
  ],
  "tools/verify_world_map_v3_native_browser.mjs": [
    "M",
    "c089591e90222b12bddf22bffb79deb2bcf4f9c5"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/motion-day.webp": [
    "A",
    "165cf12755935ab5d561525f78efd19a70890a9f"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/motion-night.webp": [
    "A",
    "ef7641c20df4c9db7c6efcba20bbae58d139fb7d"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/motion.json": [
    "A",
    "2a0b62c9e79d408f4aa08f41dd6e7e914fa5c88d"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-010.webp": [
    "A",
    "a8526fcd9417101f1302e0ec1bcecfd24a74035d"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-025.webp": [
    "A",
    "cc6352ac61d3d0583d61eaccfdffbe8320ec017c"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-040.webp": [
    "A",
    "6159a29e91325583035999f3fd22f5140a98ef72"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-055.webp": [
    "A",
    "945e649e26911241a669c694aa775f40416da85c"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-070.webp": [
    "A",
    "163cbb1ae0a5b0045b13dc9728a98dc88bcbd6b8"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-085.webp": [
    "A",
    "c46339458aaf0189fe59fa7e8423ffe30852962e"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-100.webp": [
    "A",
    "36c0a988cb4ae366306cc465eb1b5afce1d68691"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-115.webp": [
    "A",
    "c9d5bc36575edfca3c262eaaf6c433dd5c559428"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-130.webp": [
    "A",
    "c1b720090cb719d328f513bfab92d17e50602216"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-145.webp": [
    "A",
    "2deaddb4202d56fbd88e0a036a6198d81b630baf"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-160.webp": [
    "A",
    "4358f0fc88f560f08482a44c0a8dc912d35a64c2"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-175.webp": [
    "A",
    "9e80d3638e7fe3223f37b12373208388da84b2c4"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-190.webp": [
    "A",
    "a26000893abf6aff227a52f20b4f3a610201213b"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-205.webp": [
    "A",
    "6c6d14b26e78ad766abb0bcfe6af7e1c45a2a1dd"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-220.webp": [
    "A",
    "f51786050b8b525530d6670201562d9357854bc3"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-235.webp": [
    "A",
    "ffe0a7a031198a9399a1b441c8ae12faa98cfe3b"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-250.webp": [
    "A",
    "0aedac57a8b6cd526ee0aaa8cc25ad8dd0882721"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-265.webp": [
    "A",
    "d7cf31612742cecedd0af795ab04bd30c867045f"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-280.webp": [
    "A",
    "758fe9b4e79e7d3eff546375675d90bc88784955"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-295.webp": [
    "A",
    "1663349d0b8c23fbdc80b9844d3184e9e5d23ce2"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-310.webp": [
    "A",
    "8b1af16389a13d6b35f0825f3a76647c3631ee82"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-325.webp": [
    "A",
    "be30a2210b96545a1acbe4d7ca086999c7ccc909"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-340.webp": [
    "A",
    "20b83be691012c191d062ef122ece0fafe8f3d0e"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/night-355.webp": [
    "A",
    "f42c129f6a61a2c2a7140cfdcbe8e516672a22ff"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-010.webp": [
    "A",
    "ab2cf437987c46088292976b9fc4996da1209272"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-025.webp": [
    "A",
    "06582461508084cf218fe311f974b97b8d6e0c32"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-040.webp": [
    "A",
    "77669c68faf4a53166c7090251d33808e56e7eda"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-055.webp": [
    "A",
    "85d80809075d67907095333f05f058423a786df4"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-070.webp": [
    "A",
    "21361609a5bf1e51ad420ea8aa668ff161bfd112"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-085.webp": [
    "A",
    "d50cfa13c80406466a9895ce60f61610ef1cdc7c"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-100.webp": [
    "A",
    "f8d1d55e2a38f589c25c36b91809ea12036b6100"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-115.webp": [
    "A",
    "af03110f6b0dd127946e3552e018c9d9f373a8d2"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-130.webp": [
    "A",
    "28e82605ebc67995439b58d9eea1ebe5a2b1aa75"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-145.webp": [
    "A",
    "b4513f57a4d9f68fcd4da94c2a3fb1cc486b1b7a"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-160.webp": [
    "A",
    "6fea71b39a61a5de52dd722d2dd6b91a336143fb"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-175.webp": [
    "A",
    "41a83a85d4efebbd8d6abbc6fa61fe75fcd37b29"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-190.webp": [
    "A",
    "41ef8fe91dc8290d77d57b171913fa5d35278867"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-205.webp": [
    "A",
    "96057ec7db3852a18cc5614f378d4473c394031f"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-220.webp": [
    "A",
    "178fb5b7963215c82e02a4c2476acbba3264bdef"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-235.webp": [
    "A",
    "1b95b05261cc9a88bda53e18a46f74bbbd197637"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-250.webp": [
    "A",
    "1570bc4bdb942812f07ac858849ca26c0bba8b76"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-265.webp": [
    "A",
    "ecf128a0c32c3830133ae26e6cce5c140d0f710a"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-280.webp": [
    "A",
    "f29a72bf64704c3f5b035617fc46e6b44f534d33"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-295.webp": [
    "A",
    "3802a592327bea57541aa4001f46720fd569ac06"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-310.webp": [
    "A",
    "2ea58384aae07bc220ef9d5eda37f902b7031a18"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-325.webp": [
    "A",
    "bc589a0136ea1d3b86a52994dbeb91563d329576"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-340.webp": [
    "A",
    "957b5d9e1185d41b7eb303379dbf0b0248f9b094"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/view-355.webp": [
    "A",
    "db981b5353f9d86ba0f49c9396d14cb6699d10c9"
  ],
  "world-map-v3/24v-rc1/assets/citadel-continuous-v1/views.json": [
    "A",
    "d8879e578dcc2c10b25fae9dd6b029173439d954"
  ],
  "world-map-v3/24v-rc1/index.html": [
    "M",
    "7a2ea383282bcc015b7bb82c29662e004e52c456"
  ],
  "world-map-v3/24v-rc1/js/atlas.js": [
    "M",
    "c4d3970fa868054219c794bcce525b1ab2abd896"
  ],
  "world-map-v3/24v-rc1/js/game-host.js": [
    "M",
    "b39de7ed1a192abe1ea4cb15ce4676cfb4bb1066"
  ],
  "world-map-v3/24v-rc1/js/main.js": [
    "M",
    "af2d6df8a03616f0f49c3f1bd3c0fe17562c7069"
  ]
};
const git=(...args)=>execFileSync("git",args,{encoding:"utf8",maxBuffer:32*1024*1024}).trim();
export function block(hash){return `/* ${HELPER} */
if (git('ls-tree','HEAD','${HELPER}').trim()) {
 const expected='${hash}';
 assert.equal(git('rev-parse','HEAD:${HELPER}').trim(),expected);
 assert.equal(git('hash-object','--path=${HELPER}','${HELPER}').trim(),expected);
 const {verifyContinuousCitadel}=await import('./${HELPER.slice(6)}');
 verifyContinuousCitadel(expected);process.exit(0);
}
`;}
export function verifyContinuousCitadelScope(expectedHelper) {
 assert.equal(git("rev-parse",BASE+"^{tree}"),TREE);
 git("merge-base","--is-ancestor",BASE,"HEAD");
 const expected={...pinned,[HELPER]:["A",expectedHelper]};
 const names=[...Object.entries(expected).map(([p,[status]])=>status+"\t"+p),"M\t"+OWNER].sort();
 assert.deepEqual(git("diff","--name-status","--no-renames",BASE,"HEAD").split("\n").sort(),names);
 for(const [path,[,hash]] of Object.entries(expected)){
   assert.equal(git("rev-parse","HEAD:"+path),hash,path);
   assert.equal(git("hash-object","--path="+path,path),hash,path);
 }
 const earlier=git("show",BASE+":"+OWNER);
 assert.equal(earlier.split(ANCHOR).length,2);
 const dispatch=earlier.replace(ANCHOR,block(expectedHelper)+ANCHOR);
 assert.equal(git("show","HEAD:"+OWNER),dispatch);
 assert.equal(readFileSync(OWNER,"utf8").trim(),dispatch);
 git("diff","--exit-code","HEAD","--");
 assert.equal(git("ls-files","--others","--exclude-standard","--","index.html","map.json","world-map-v3",
   "tactical-ops-src","js","css","tools","images","assets",".github/workflows","docs"),"");
}
export function verifyContinuousCitadel(expectedHelper) {
 verifyContinuousCitadelScope(expectedHelper);
 const folder=mkdtempSync(join(tmpdir(),"continuous-citadel-history-")), checkout=join(folder,"base");
 try {
   git("worktree","add","--detach",checkout,BASE);
   execFileSync(process.execPath,[OWNER],{cwd:checkout,stdio:"inherit"});
 } finally {
   try {git("worktree","remove","--force",checkout);} finally {rmSync(folder,{recursive:true,force:true});}
 }
 console.log("PASS Continuous Citadel exact current-main scope and unchanged historical release chain");
}
