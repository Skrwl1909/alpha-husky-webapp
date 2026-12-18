import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const window = {location: {origin:"https://app.alphahusky.win"}};
const ctx = {window,URL};
const real = process.argv.includes("--real-registry");
if (real) runInNewContext(readFileSync("js/player_identity_art.js", "utf8"),ctx);
else window.AH_PLAYER_IDENTITY_ART = {
  lunarhowl: {avatar:"/assets/player_identity/lunarhowl-avatar.webp", portrait:"/assets/player_identity/lunarhowl-portrait.webp"},
  frostborn: {avatar:"/assets/player_identity/frostborn-avatar.webp", portrait:"/assets/player_identity/frostborn-portrait.webp"}
};
runInNewContext(readFileSync("js/player_appearance.js", "utf8"),ctx);
const id = window.AHPlayerIdentity;
const frost = window.AH_PLAYER_IDENTITY_ART.frostborn;
const moon = window.AH_PLAYER_IDENTITY_ART.lunarhowl;
assert.ok(frost?.avatar && frost?.portrait && moon?.avatar);
assert.equal(id.resolve({skin:null,skinKey:"frostborn",skin_url:"/assets/skins/frostborn_skin.webp"}).src,moon.avatar);
assert.equal(id.resolve({skin:null,skin_url:"/assets/skins/frostborn_skin.webp"},{variant:"fullBody"}).src,"/assets/skins/lunarhowl_skin.webp");
for (const subject of [{skin:"Frostborn"}, {skin:{key:"Frostborn"}}, {equippedSkin:"frostborn"}, {skin_url:"/assets/skins/frostborn_skin.webp?v=1"}, {skinKey:"frostborn"}]) {
  assert.equal(id.resolve(subject).src,frost.avatar);
  assert.equal(id.resolve(subject,{variant:"portrait"}).src,frost.portrait);
}
assert.equal(id.resolve({skinKey:"new_skin",avatarUrl:moon.avatar}).src,"");
assert.equal(id.resolve({skinKey:"new_skin"},{allowPlaceholder:true}).src,"/assets/player_identity/unavailable.svg");
assert.equal(id.resolve({}).src,"");
assert.equal(id.resolve({skinKey:"constructor"}).src,"");
assert.equal(id.resolve({skinKey:"constructor"},{variant:"fullBody"}).src,"");
assert.equal(id.resolve({skinKey:"coldncursed_warden"}).src,"");
assert.equal(id.resolve({skin_url:"https://invalid.example/skins/frostborn_skin.webp"}).src,"");
assert.equal(id.resolve({avatarUrl:"/x/..//invalid.example/abc.webp"}).src,"");
assert.equal(id.resolve({avatarUrl:"//invalid.example/abc.webp"}).src,"");
assert.equal(id.resolve({avatarUrl:"/images/ah.png"}).src,"");
assert.equal(id.resolve({avatarUrl:"/assets/skins/frostborn_skin.webp"}).src,"");
assert.equal(id.resolve({avatarUrl:"/assets/legacy/portrait.webp"},{historical:true}).src,"/assets/legacy/portrait.webp");
assert.equal(id.resolve({skinKey:"future",avatarUrl:"/assets/legacy/portrait.webp"},{historical:true}).src,"/assets/legacy/portrait.webp");
assert.equal(id.resolve({avatarUrl:"/assets/legacy/portrait.webp"},{variant:"fullBody"}).verified,false);
assert.equal(id.resolve({skin:{key:"frostborn",img:"/assets/skins/frostborn_skin.webp"}},{variant:"fullBody"}).src,"/assets/skins/frostborn_skin.webp");
assert.equal(id.resolve({heroImg:"/assets/legacy/portrait.webp"},{variant:"fullBody"}).verified,false);
assert.match(id.markup({skinKey:"frostborn"},{label:'a"<b>',frame:"standard"}),/ah-player-frame--standard.*alt="a&quot;&lt;b&gt;"/);
assert.doesNotMatch(id.markup({skinKey:"frostborn"},{className:'" onerror="alert(1)'}),/class="ah-player-avatar" onerror=/);
assert.equal(id.markup({}),"");
assert.equal(id.resolve({skinKey:"frostborn"},{variant:"combatSprite"}).src,"");
const a = {}, b = {};
window.__ahAlphaAccountSession = a;
window.Telegram = {WebApp:{initDataUnsafe:{user:{id:123}}}};
window.__AH_PROFILE_IDENTITY__ = {session:a,telegramUser:123,record:{skinKey:"frostborn"}};
assert.equal(id.currentRecord().skinKey,"frostborn");
window.__ahAlphaAccountSession=b;
assert.equal(id.currentRecord(),null);
window.__ahAlphaAccountSession=a;
window.Telegram.WebApp.initDataUnsafe.user.id=456;
assert.equal(id.currentRecord(),null);
assert.equal(id.resolve({},{historical:true}).src,"");
console.log("PASS: equipped-key/default/URL resolution, distinct variants, neutral and historical fallbacks, sanitization, share guard, and account isolation.");
