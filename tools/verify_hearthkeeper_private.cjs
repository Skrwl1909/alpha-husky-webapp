const a=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const w={location:{origin:'https://example.invalid'},document:{addEventListener(){}},__ahAlphaAccountSession:{sessionToken:'fixture'}};
const ctx=vm.createContext({window:w,URL,console});
for(const f of ['js/player_identity_art.js','js/player_appearance.js']) vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const I=w.AHPlayerIdentity, record={skin:{key:'lunarhowl',img:'/assets/skins/lunarhowl_skin.webp'}};
const art={key:'hearthkeeper',img:'/assets/skins/hearthkeeper_skin.webp'}, receipt={key:'heart_of_the_pack',skin:'hearthkeeper',skinEquipped:true};
const scope=I.privateScope();
w.__AH_PROFILE_IDENTITY__={session:w.__ahAlphaAccountSession,record};
I.acceptPrivateVisual(record,art,receipt,scope);
for(const variant of ['avatar','portrait','fullBody']){
 const privateArt=I.resolve(record,{privateSelf:true,variant});
 a.match(privateArt.src,/hearthkeeper/); a.ok(fs.statSync('.'+privateArt.src).size);
 for(const row of [record,{...record,privateVisualSkin:art},{skin:art},{skin:{img:art.img+'?old=1'}},{avatar:{img:privateArt.src}},{heroImg:privateArt.src}]){
  a.doesNotMatch(I.resolve(row,{historical:true,variant,allowPlaceholder:true}).src,/hearthkeeper/);
  a.doesNotMatch(I.resolve(row,{variant,allowPlaceholder:true}).src,/hearthkeeper/);
 }
}
a.doesNotMatch(w.AHPlayerAppearance.resolve({skin:art}).imageUrl,/hearthkeeper/);
w.__ahAlphaAccountSession={sessionToken:'next'};
a.doesNotMatch(I.resolve(record,{privateSelf:true}).src,/hearthkeeper/);
I.acceptPrivateVisual(record,art,receipt,scope);
a.doesNotMatch(I.resolve(record,{privateSelf:true}).src,/hearthkeeper/);
w.__AH_PROFILE_IDENTITY__={session:w.__ahAlphaAccountSession,record};
I.acceptPrivateVisual(record,art,{...receipt,skinEquipped:false},I.privateScope());
a.doesNotMatch(I.resolve(record,{privateSelf:true}).src,/hearthkeeper/);
const g=fs.readFileSync('js/skins.js','utf8');
a.match(g, /row\.cosmeticOnly === true && _owned\.includes\(hearthKey\)/);
a.match(g,/if \(key === hearthKey\) \{[^]*openHearth[^]*return;[^]*skins\/flex/);
console.log('PASS resolver: own variants, historical and legacy fallback, forged remote marker, changed auth, unequip; gallery guards present');
