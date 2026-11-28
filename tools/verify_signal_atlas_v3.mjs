import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {writeFileSync,mkdirSync} from 'node:fs';
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});
const out=process.env.ATLAS_V3_OUT??'artifacts/atlas-v3';mkdirSync(out,{recursive:true});
try{
 const load=p=>server.ssrLoadModule('/tactical-ops-src/'+p+'.ts');
 const [growth,rules,battle,skills,targets]=await Promise.all(['data/playerGrowth','data/atlas/rules','combat/battle','combat/skills','combat/targeting'].map(load));
 const catalog=rules.ATLAS_CATALOG;assert.equal(catalog.nodes.length,24);
 const records=[];
 const ancestors=n=>[...new Set([...n.requires.flatMap(id=>ancestors(catalog.nodes.find(x=>x.id===id))),...n.requires])];
 for(const node of catalog.nodes){
  function scenario(enabled){
   const owned=ancestors(node);if(enabled)owned.push(node.id);
   const snapshot={version:3,revision:0,heroes:Object.keys(growth.HERO_SKILLS).map(id=>({heroId:id,discipline:id===node.heroId?node.discipline:null,ranks:id===node.heroId?Object.fromEntries(growth.HERO_SKILLS[id].map(s=>[s,2])):{},...(id===node.heroId?{atlasNodes:owned}: {})}))};
   growth.validateGrowthSnapshot(snapshot);
   const spawns=[{id:node.heroId,defId:node.heroId,c:2,r:2},{id:'leader',defId:'leader',c:3,r:3}];
   if(node.heroId!=='alpha')spawns.push({id:'alpha',defId:'alpha',c:1,r:2});
   let state=battle.createBattle(null,spawns,null,null,null,null,snapshot);
   for(let i=0;i<3;i++){state=battle.beginUnitTurn(state,'leader').state;
   const hit=battle.trySkill(state,'leader-strike',node.heroId);assert(hit.ok);state=hit.state;}
   if(node.effect.requiresStatus||node.effect.append?.requiresStatus){
    state=battle.beginUnitTurn(state,'alpha').state;
    if(node.heroId!=='alpha'){const m=battle.tryMove(state,2,3);assert(m.ok);state=m.state;}
    const rend=battle.trySkill(state,'alpha-rend','leader');assert(rend.ok,node.id+' setup rend '+rend.reason);state=rend.state;
   }
   state=battle.beginUnitTurn(state,node.heroId).state;
   if(node.effect.condition==='moved'){const move=battle.tryMove(state,2,3);assert(move.ok);state=move.state;}
   const caster=state.units.find(u=>u.id===node.heroId);
   const resolved=skills.unitSkills(caster).find(s=>growth.canonicalGrowthSkillId(s.id)===node.skillId);assert(resolved);
   const target=resolved.targetType==='ALLY_SINGLE'?node.heroId:targets.skillNeedsTargetPick(resolved)?'leader':undefined;
   const original=JSON.stringify(state),result=battle.trySkill(state,resolved.id,target);assert(result.ok,node.id+' rejected action');
   assert.equal(JSON.stringify(state),original,'action mutated input');
   return {skill:resolved,state:result.state,events:result.events};
  }
  const before=scenario(false),after=scenario(true);
  assert.notDeepEqual(after.skill,before.skill,node.id+' has no resolved change');
  assert.equal(after.state.units.find(u=>u.id===node.heroId).skillIds.length,3,'fourth action');
  const measured=r=>r.state.units.map(u=>({id:u.id,hp:u.hp,statuses:u.statuses,cooldowns:u.cooldowns}));
  assert.notDeepEqual(measured(after),measured(before),node.id+' only changes metadata');
  records.push({id:node.id,before:measured(before),after:measured(after),effect:node.description});
 }
 const {specializationLayout}=await server.ssrLoadModule('/tactical-ops-src/ui/signalAtlas/SpecializationAtlas.tsx');
 for(const id of Object.keys(growth.HERO_SKILLS)){
  const layout=specializationLayout(id),ids=new Set(layout.map(n=>n.id));assert.equal(ids.size,layout.length);
  for(const n of layout){assert(n.x>=70&&n.x<=690);assert(n.requires.every(p=>ids.has(p)));}
 }
 // Fifty synthetic talents stress the actual production layout, never shipped as unlocks.
 const synthetic=Array.from({length:50},(_,i)=>({...catalog.nodes[i%8],id:'stress:'+i,heroId:'alpha',discipline:i<25?'vanguard':'howlkeeper',requires:[],rankRequirements:[]}));
 const stress=specializationLayout('alpha',synthetic);
 for(let i=0;i<stress.length;i++)for(let j=i+1;j<stress.length;j++)assert(Math.hypot(stress[i].x-stress[j].x,stress[i].y-stress[j].y)>=100,'stress node collision');
 writeFileSync(out+'/engine-effects.json' ,JSON.stringify(records,null,2));
 console.log('PASS 24/24 controlled engine effect comparisons; exactly three actions; input immutability.');
}finally{await server.close();}
