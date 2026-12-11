/** Runs the real Forge gesture with isolated authenticated-transport fixtures, never live. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const s=fs.readFileSync('js/forge.js','utf8'), helper=fs.readFileSync('js/equipment_instances_v1.js','utf8');
const begin=s.indexOf('    async function doUpgrade(it)'),end=s.indexOf('    const selected = eq.find',begin);assert(begin>=0&&end>begin);
const action=s.slice(begin,end)+'\ndoUpgrade',A='aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',B='bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const item={key:'rustfang',slot:'weapon',canUpgrade:true,name:'Rustfang',stars:4};
const side=(id,revision)=>({revision,instances:id?{[id]:{instanceId:id,itemKey:'rustfang',data:{level:4,stat_bonus:{}},locked:false}}:{},worn:id?{weapon:id}:{}});
const state=(id,rev)=>({equipped:[{...item,...(id?{instanceId:id}:{})}],equipmentInstancesV1:side(id,rev)});
const good=(id,rev)=>({ok:true,result:{ok:true,instanceId:id,gearRevision:rev}});
function rig(before,replies,options={}){
 const {after=before,seen=false,preview=before}=options;
 const posts=[],events=[],toasts=[];let loads=0,seq=0;
 const c=vm.createContext({window:{dispatchEvent:e=>events.push(e.type)},CustomEvent:class{constructor(t){this.type=t;}},_state:before,previewState:preview,_equipmentIdentitySeen:seen,_versionedForgePending:null,_busy:false,_useIceCrystal:false,_ctx:{buildingId:'qa'},_tg:null,draw(){},logActionPerf(){},rid:()=> 'qa-run-'+(++seq),post:(p,b)=>{posts.push([p,JSON.parse(JSON.stringify(b))]);const reply=replies.shift();if(reply instanceof Error)throw reply;return reply;},loadState(){loads++;c._state=after;},confirmedForgeDelta:()=>({proof:true}),toast:t=>toasts.push(t)});
 vm.runInContext(helper,c);
 return {c,act:vm.runInContext(action,c),posts,events,toasts,loads:()=>loads};
}
const success=await (async()=>{const q=rig(state(null,7),[good(A,8)],{after:state(A,8)});await q.act(item);return q;})();
assert.deepEqual(success.posts,[['/webapp/forge/upgrade',{buildingId:'qa',slot:'weapon',run_id:'qa-run-1',use_ice_crystal:false,gearRevision:7,instanceId:null}]]);
assert(success.events.includes('ah:armory-upgrade-confirmed'));
const swapped=rig(state(A,9),[good(A,10)],{after:state(B,11)});await swapped.act(item);
assert.equal(swapped.posts[0][1].instanceId,A);assert(!swapped.events.includes('ah:armory-upgrade-confirmed'));
const stale=rig(state(A,9),[Object.assign(Error('Bad request'),{data:{reason:'gear_preview_stale'},status:400})],{after:state(B,10)});await stale.act(item);
assert.equal(stale.posts.length,1);assert.equal(stale.loads(),1);assert(stale.toasts.some(x=>/changed/.test(x)));assert.equal(stale.events.length,0);
const oldNode=rig(state(B,10),[good(A,10)],{preview:state(A,9)});await oldNode.act(item);assert.equal(oldNode.posts.length,0);
const malformed=rig({equipped:[item],equipmentInstancesV1:{revision:0,instances:{},worn:{weapon:A}}},[{ok:true}]);await malformed.act(item);assert.equal(malformed.posts.length,0);
const legacyState={equipped:[item]},legacy=rig(legacyState,[{ok:true}]);await legacy.act(item);
assert(!('instanceId' in legacy.posts[0][1]));assert(!('gearRevision' in legacy.posts[0][1]));assert(legacy.events.includes('ah:armory-upgrade-confirmed'));
const withheld=rig(legacyState,[{ok:true}],{seen:true});await withheld.act(item);assert.equal(withheld.posts.length,0);
const uncertain=rig(state(A,9),[{},good(A,10)],{after:state(A,10)});
await uncertain.act(item);assert.equal(uncertain.events.length,0);assert.equal(uncertain.loads(),0);
await uncertain.act({...item,key:'another-item'});assert.equal(uncertain.posts.length,1);
await uncertain.act(item);assert.deepEqual(uncertain.posts[0],uncertain.posts[1]);assert(uncertain.events.includes('ah:armory-upgrade-confirmed'));
console.log('PASS Equipment Forge real gesture: 8 cases, including exact uncertain retry, stale/live compatibility and receipt binding');
