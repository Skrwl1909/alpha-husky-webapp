import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('js/equipment_instances_v1.js','utf8');
const values=new Map();
function open(uid) {
  const window={__PROFILE__:{uid}};
  const localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  vm.runInNewContext(source,{window,localStorage});
  return window.EquipmentInstancesV1;
}
for (const [kind,args] of [['shop',['test_weapon']],['shard_craft',['forge','armor',3,1]]]) {
  const first=open('1234').paidIntent(kind,args);
  assert(!first.pending);
  assert.equal(first.begin(()=>kind+'-first'),kind+'-first');
  first.finish(null, new Error('connection reset'));
  const reload=open('1234').paidIntent(kind,args);
  assert(reload.pending);
  assert.equal(reload.begin(()=>kind+'-incorrect'),kind+'-first');
  assert(!open('1235').paidIntent(kind,args).pending);
  assert(!open('1234').paidIntent(kind,[...args,'different']).pending);
  reload.finish({ok:true});
  const deliberate=open('1234').paidIntent(kind,args);
  assert(!deliberate.pending);
  assert.equal(deliberate.begin(()=>kind+'-new'),kind+'-new');
  deliberate.finish(null,{status:409,data:{reason:'NOT_ENOUGH_MATERIALS'}});
  assert(!open('1234').paidIntent(kind,args).pending);
}
console.log('PASS Shop and Craft keep the same intent after a lost acknowledgement and reload; confirmed orders and authoritative rejections release it; account and purchase boundaries stay separate.');
