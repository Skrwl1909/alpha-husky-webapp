import assert from 'node:assert/strict';
import {createServer} from 'vite';
const v=await createServer({configFile:false,server:{middlewareMode:true,hmr:false},appType:'custom'});
try{
 const {interceptLossAdvice}=await v.ssrLoadModule('/tactical-ops-src/ui/fieldLossAdvice.ts');
 const courier={id:'courier',team:'enemy',hp:68,maxHp:68,c:9,r:6,defeated:false};
 const alpha={id:'alpha',defId:'alpha',name:'Test',team:'ally',hp:105,maxHp:120,defeated:false,skillIds:['alpha-strike','alpha-howl'],growth:{heroId:'alpha',discipline:'vanguard',ranks:{'alpha-strike':2}}};
 const cnc={id:'ally-02',defId:'ally-02',name:'CNC',team:'ally',hp:96,maxHp:96,defeated:false,skillIds:['u02-suppress']};
 const pet={id:'pet:qa',defId:'pet:qa',name:'Crow Pup',team:'ally',hp:78,maxHp:78,defeated:false,skillIds:['pet-hamstring']};
 const snapshot={runId:'qa-current',missionId:'field-relay-intercept',battle:{outcome:'defeat',failureReason:'TARGET_ESCAPED',objective:{type:'INTERCEPT',targetId:'courier',exit:{c:9,r:6}},units:[alpha,cnc,pet,courier],results:{victory:false,objectiveComplete:false,squadStanding:3,squadDeployed:3}}};
 const receipt={runId:'qa-current',missionId:'field-relay-intercept',victory:false,legacyReport:false,failureReason:'TARGET_ESCAPED'};
 const check=(m,s)=>interceptLossAdvice(m,s);
 const checks=[];
 const test=(name,run)=>{run();checks.push(name)};
 const mutate=(fn)=>{const t=structuredClone(snapshot);fn(t);return t};
 test('matched terminal receipt exposes actual facts and accepted rank/companion',()=>{const result=check(receipt,snapshot);assert(result);assert.match(result.evidence,/68\/68 HP · 3\/3 squad standing/);assert.match(result.action,/does not establish an equipment deficit/);assert(result.kit.some(k=>k.includes('Crow Pup · HAMSTRING')&&k.endsWith('range 1')));assert(result.kit.some(k=>k.includes('STRIKE R2')&&k.endsWith('1–3')));assert(!result.kit.some(k=>k.includes('PRESSURE')));});
 test('no source mutation',()=>{const before=JSON.stringify(snapshot);check(receipt,snapshot);assert.equal(JSON.stringify(snapshot),before)});
 test('missing source or receipt fails closed',()=>{assert.equal(check(receipt,null),null);assert.equal(check(null,snapshot),null)});
 test('stale run / mission / receipt reason fails closed',()=>{for(const r of [{...receipt,runId:'other'},{...receipt,missionId:'field-relay-hold'},{...receipt,legacyReport:true},{...receipt,failureReason:'DEADLINE'},{...receipt,victory:true}])assert.equal(check(r,snapshot),null)});
 test('ongoing/winning/mismatched snapshot gives no advice',()=>{for(const t of [mutate(s=>s.battle.outcome='ongoing'),mutate(s=>s.battle.outcome='victory'),mutate(s=>s.battle.failureReason='DEADLINE'),mutate(s=>s.battle.results.victory=true),mutate(s=>s.battle.results.objectiveComplete=true),mutate(s=>s.battle.objective.type='HOLD')])assert.equal(check(receipt,t),null)});
 test('courier not confirmed on exit refuses diagnosis',()=>{assert.equal(check(receipt,mutate(s=>s.battle.units[3].c=8)),null)});
 test('terminal HP and standing count are checked',()=>{for(const x of [mutate(s=>s.battle.units[3].hp=0),mutate(s=>s.battle.units[3].hp=90),mutate(s=>s.battle.results.squadStanding=2),mutate(s=>s.battle.results.squadDeployed=2)])assert.equal(check(receipt,x),null)});
 test('unavailable or unknown role variant never promoted',()=>{const x=mutate(s=>{s.battle.units[2].skillIds=['pet-brace'];s.battle.units[1].skillIds=['unknown'];});const d=check(receipt,x);assert.equal(d.kit.length,1);assert(!d.kit.join(' ').includes('HAMSTRING'))});
 test('actual Disruptor alternative if no companion slow',()=>{const x=mutate(s=>{s.battle.units[2].skillIds=['pet-dampen'];s.battle.units[1].skillIds=['u02-pressure-disruptor']});const d=check(receipt,x);assert(d.kit.some(k=>k.includes('CNC · PRESSURE slows initiative')));assert(!d.kit.join(' ').includes('HAMSTRING'))});
 test('injured courier and lost squad use exact facts without equipment statement',()=>{const x=mutate(s=>{s.battle.units[3].hp=14;s.battle.units[2].defeated=true;s.battle.units[2].hp=0;s.battle.results.squadStanding=2;});const d=check(receipt,x);assert.match(d.evidence,/14\/68 HP · 2\/3 squad standing/);assert(!d.action.includes('equipment deficit'));});
 test('unknown ability set may show objective-only guidance',()=>{const x=mutate(s=>s.battle.units.filter(u=>u.team==='ally').forEach(u=>u.skillIds=['unknown']));const d=check(receipt,x);assert(d.kit.length===0);assert(d.action.includes('Patrol kills are optional'));});
 console.log('FIELD_LOSS_ADVICE_PASS',checks.length,checks);
}finally{await v.close()}
