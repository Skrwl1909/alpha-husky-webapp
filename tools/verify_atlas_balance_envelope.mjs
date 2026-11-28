import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createServer} from 'vite';
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false}});
try{
 const growth=await server.ssrLoadModule('/tactical-ops-src/data/playerGrowth.ts');
 const preview=await server.ssrLoadModule('/tactical-ops-src/data/buildPreview.ts');
 const fixtures=JSON.parse(readFileSync('../backend/tests/signal_atlas_v3/budget-fixtures.json'));
 let count=0;const max={damage:0,heal:0,cooldown:0,range:0,radius:0,duration:0};
 for(const snapshot of fixtures){growth.validateGrowthSnapshot(snapshot);
  for(const h of snapshot.heroes)for(const kodaSidegrade of [null,'A','B'])for(const shadowSidegrade of [null,'A','B']){
   for(const id of growth.HERO_SKILLS[h.heroId]){
    const skill=growth.resolveGrowthSkill(preview.growthPreviewBase(id,{kodaSidegrade,shadowSidegrade}),growth.growthHero(snapshot,h.heroId));
    assert(skill.cooldownMax>=0&&skill.cooldownMax<=6);assert(skill.maxRange<=7&&skill.radius<=5);
    max.cooldown=Math.max(max.cooldown,skill.cooldownMax);max.range=Math.max(max.range,skill.maxRange);max.radius=Math.max(max.radius,skill.radius);
    for(const e of skill.effects){assert(Number.isFinite(e.multiplier??0));
     if(e.kind==='damage'){assert((e.multiplier??1)>0&&(e.multiplier??1)<=2);max.damage=Math.max(max.damage,e.multiplier??1);}
     if(e.kind==='heal'){assert((e.base??0)<=64);max.heal=Math.max(max.heal,e.base??0);}
     if(e.kind==='status'){assert((e.duration??1)>=1&&(e.duration??1)<=8);max.duration=Math.max(max.duration,e.duration??1);if(e.status==='GUARD')assert(e.value<=.5);}
    }count++;
   }
  }
 }
 writeFileSync('artifacts/atlas-v3/balance-envelope.json',JSON.stringify({validBuilds:fixtures.length,resolvedSkills:count,max,scope:'All closed subsets under the 12-point budget and legacy sidegrades; structural envelope, not a player study.'},null,2));
 console.log('PASS',count,'resolved skills across all affordable builds and teammate sidegrades',max);
}finally{await server.close();}
