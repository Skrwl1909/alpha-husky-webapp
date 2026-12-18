import assert from "node:assert/strict";
import {readdirSync,readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const manifest=JSON.parse(readFileSync("docs/FROSTBOUND_RING_PREMIUM_V1_ASSETS.json","utf8"));
const root="images/pet_arena/frostbound-v1";
const disk=readdirSync(root,{recursive:true}).filter(p=>String(p).endsWith(".webp")).map(p=>root+"/"+p).sort();
assert.deepEqual(disk,manifest.assets.map(a=>a.path).sort(),"Only explicitly used runtime assets are shipped");
for(const a of manifest.assets){
  const b=readFileSync(a.path);
  assert.equal(b.length,a.bytes,a.path);
  assert.equal(createHash("sha256").update(b).digest("hex"),a.sha256,a.path);
  assert.equal(b.toString("ascii",0,4),"RIFF",a.path);
  assert.equal(b.toString("ascii",8,12),"WEBP",a.path);
}
assert.equal(manifest.assets.length,13);
assert.equal(manifest.assets.reduce((n,a)=>n+a.bytes,0),manifest.total_runtime_new_bytes);
const css=readFileSync("css/pet_arena.css","utf8"), js=readFileSync("js/arena.js","utf8");
assert(css.includes("/v1/arena/frostbound-ring.webp")&&css.includes("/v1/arena/frostbound-hall-of-champions-v1.webp"));
assert(js.includes("ring-premium-v1")&&readFileSync("js/boot_loaders.js","utf8").includes("ring-premium-v1"),"independent Arena cache versions");
console.log("PASS",manifest.assets.length,"canonical WebPs",manifest.total_runtime_new_bytes,"bytes; no unused review-only graphics");
