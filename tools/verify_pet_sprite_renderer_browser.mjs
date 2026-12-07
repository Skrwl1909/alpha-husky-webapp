import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ["--no-sandbox"]
});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.setContent('<style>.host{width:96px;height:96px}.petSprite{width:100%;height:100%} #offscreen{margin-top:1300px}</style><div id="motion" class="host"></div><div id="bad" class="host"></div><div id="legacy" class="host"></div><div id="offscreen" class="host"></div>');
  await page.addScriptTag({ path: fileURLToPath(new URL("../js/pet_sprite.js", import.meta.url)) });
  const result = await page.evaluate(() => {
    const pixels = document.createElement("canvas");
    pixels.width = 24;
    pixels.height = 24;
    const ctx = pixels.getContext("2d");
    for (let row = 0; row < 3; row++) {
      for (let index = 0; index < 3; index++) {
        ctx.fillStyle = `rgb(${50 + index * 50}, ${20 + row * 70}, 210)`;
        ctx.fillRect(index * 8, row * 8, 8, 8);
      }
    }
    const url = pixels.toDataURL();
    const sprite = { frameW:8,frameH:8,cols:3,style:"smooth",rows:{
      idle:{row:0,frames:2,fps:1}, attack:{row:1,frames:3,fps:20,next:"idle"}, defeat:{row:2,frames:2,fps:20,hold:true}
    }};
    const fallbackUrl = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path fill="orange" d="M0 0h8v8H0z"/></svg>');
    window.AHPetMotionV1 = {rustypup:{spriteSheetUrl:url,sprite,fallbackUrl}};
    const pet = {pet_key:"rustypup"};
    const host = id => document.getElementById(id);
    window.motion = PetSprite.mount(host("motion"),pet);
    window.bad = PetSprite.mount(host("bad"), {spriteSheetUrl:url,sprite:{...sprite, rows:{idle:{row:3,frames:3}}},img:fallbackUrl});
    window.legacy = PetSprite.mount(host("legacy"), {spriteSheetUrl:url,sprite:{frameW:8,frameH:8,cols:3,fps:2,rows:{idle:0,walk:1}},img:fallbackUrl});
    window.offscreen = PetSprite.mount(host("offscreen"), pet);
    window.readFrame = which => Array.from(window[which].canvas.getContext("2d").getImageData(0,0,1,1).data);
    return {
      canonical:PetSprite.hasBundled(pet),
      unrelated:PetSprite.hasBundled({pet_key:"another", type:"rustypup"}),
      defeat:motion.hasState("defeat"), missing:motion.supports("sleep"),
      noInitialAtlasRequest:!offscreen.ready,
      removedHostNotYetVisible:offscreen.canvas.style.display === "none"
    };
  });
  assert.deepEqual(result, {canonical:true, unrelated:false, defeat:true, missing:false, noInitialAtlasRequest:true, removedHostNotYetVisible:true});
  await page.waitForFunction(() => motion.ready && legacy.ready && bad.failed);
  assert.equal(await page.evaluate(() => bad.fallback.style.display !== "none" && bad.canvas.style.display === "none"),true);
  assert.equal(await page.evaluate(() => offscreen.ready),false);
  assert.deepEqual(await page.evaluate(() => {motion.play("attack"); return readFrame("motion")}),[50,90,210,255]);
  await page.waitForFunction(() => motion.state === "idle");
  await page.evaluate(() => motion.play("defeat"));
  await page.waitForFunction(() => readFrame("motion")[0] === 100 && readFrame("motion")[1] === 160);
  await page.waitForTimeout(250);
  assert.deepEqual(await page.evaluate(() => readFrame("motion")),[100,160,210,255]);
  assert.deepEqual(await page.evaluate(() => {motion.play("attack", {still:true}); return readFrame("motion")}),[150,90,210,255]);
  await page.waitForTimeout(220);
  assert.equal(await page.evaluate(() => motion.state),"attack");
  await page.evaluate(() => legacy.play("walk"));
  assert.deepEqual(await page.evaluate(() => readFrame("legacy")),[50,90,210,255]);
  await page.evaluate(() => document.getElementById("offscreen").scrollIntoView());
  await page.waitForFunction(() => offscreen.ready && motion.canvas.style.display === "none");
  await page.evaluate(() => document.body.scrollIntoView());
  await page.waitForFunction(() => motion.canvas.style.display === "block");
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.waitForFunction(() => motion.fallback.style.display !== "none" && motion.canvas.style.display === "none");
  await page.evaluate(() => { document.getElementById("motion").replaceChildren(); offscreen.destroy(); });
  await page.emulateMedia({reducedMotion:"no-preference"});
  assert.deepEqual(await page.evaluate(() => motion.canvas.isConnected || offscreen.el.isConnected),false);
  assert.deepEqual(errors,[]);
  console.log("PetSprite: exact identity, legacy rows, one-shot return/hold, still pose, undersized atlas fallback, offscreen pause and reduced motion PASS");
} finally {
  await browser.close();
}
