import assert from 'node:assert/strict';
import { convertTiledDefenseMap as convert } from './tiled-defense-export.mjs';
import { writeFileSync } from 'node:fs';
const tw=32,th=32;
const point = (name,c,r,properties=[])=>({name,point:true,x:(c+0.5)*tw,y:(r+0.5)*th,rotation:0,properties});
const prop=(name,value)=>({name,type:typeof value==='number'?'int':'string',value});
const poly=(name,coords)=>{const [c,r]=coords[0];return {name,x:(c+0.5)*tw,y:(r+0.5)*th,polyline:coords.map(([x,y])=>({x:(x-c)*tw,y:(y-r)*th})),rotation:0};};
const fixture={type:'map',orientation:'orthogonal',infinite:false,width:10,height:7,tilewidth:tw,tileheight:th,renderorder:'right-down',version:'1.10',tiledversion:'1.12.2',properties:[prop('id','v1-geometry-example'),prop('integrity',3)],layers:[
  {name:'Relay',type:'objectgroup',objects:[point('relay',1,3)]},
  {name:'Paths',type:'objectgroup',objects:[
    poly('north',[[9,0],[9,1],[1,1],[1,2]]),
    poly('center',[[9,3],[2,3]]),
    poly('south',[[9,6],[9,5],[1,5],[1,4]])
  ]},
  {name:'Placement',type:'objectgroup',objects:[0,2,4,6].map(r=>({name:'zone',x:2*tw,y:r*th,width:7*tw,height:th,rotation:0}))},
  {name:'Arrivals',type:'objectgroup',objects:[
    ...[[1,'north',9,0,0,1,'runner'],[2,'south',9,6,0,1,'runner'],[3,'center',9,3,4000,2,'skirmisher'],[4,'north',9,0,4000,2,'runner'],[5,'south',9,6,8000,3,'disruptor'],[6,'center',9,3,8000,3,'runner']].map(([i,l,c,r,t,w,k])=>point('sd-'+i,c,r,[prop('lane',l),prop('atMs',t),prop('wave',w),prop('kind',k)]))
  ]},
  {name:'Decoration',type:'imagelayer',image:'placeholder-not-loaded.png'}
]};
let n=0;
const verifies=(name,fn)=>{fn();console.log('PASS '+name);n++;};
const fail=(name,edit,pattern)=>verifies(name,()=>{const f=structuredClone(fixture);edit(f);assert.throws(()=>convert(f),pattern);});
const result=convert(fixture);
verifies('canonical grid parity with actual V1 paths and legal placement',()=>{
  assert.deepEqual([result.cols,result.rows,result.relay,result.integrity],[10,7,{c:1,r:3},3]);
  const west=(r,from,to)=>Array.from({length:from-to+1},(_,i)=>({c:from-i,r}));
  assert.deepEqual(result.paths.north,[{c:9,r:0},...west(1,9,1),{c:1,r:2}]);
  assert.deepEqual(result.paths.center,west(3,9,2));
  assert.deepEqual(result.paths.south,[{c:9,r:6},...west(5,9,1),{c:1,r:4}]);
  assert.equal(result.placementCells.length,28);assert.equal(result.arrivals.length,6);
});
verifies('deterministic canonical output regardless of arrival object order',()=>{
  const f=structuredClone(fixture);f.layers[3].objects.reverse();assert.equal(JSON.stringify(convert(f)),JSON.stringify(result));
});
verifies('all cells inside map, no duplicate placements, exact schedule',()=>{
  assert.equal(new Set(result.placementCells.map(p=>p.c+','+p.r)).size,28);
  assert.deepEqual(result.arrivals.map(a=>a.atMs),[0,0,4000,4000,8000,8000]);
});
fail('reject isometric',f=>f.orientation='isometric',/finite orthogonal/);
fail('reject infinite',f=>f.infinite=true,/finite orthogonal/);
fail('reject layer offset',f=>f.layers[1].offsetx=16,/transform/);
fail('reject duplicate semantic layer',f=>f.layers.push(f.layers[1]),/unique top-level/);
fail('reject map rectangle dimensions',f=>f.width=0,/dimensions/);
fail('reject unaligned relay',f=>f.layers[0].objects[0].x+=1,/centered/);
fail('reject diagonal',f=>f.layers[1].objects[0].polyline[1].x=-32,/diagonal/);
fail('reject endpoint outside map',f=>f.layers[1].objects[0].polyline[1].x=32,/out-of-bounds/);
fail('reject discontinuous endpoint',f=>f.layers[1].objects[0].polyline.pop(),/adjacent/);
fail('reject repeat path cell',f=>f.layers[1].objects[0].polyline.splice(1,0,{x:0,y:32},{x:0,y:0}),/repeats/);
fail('reject duplicate route name',f=>f.layers[1].objects[1].name='north',/duplicate path/);
fail('reject route crosses Relay',f=>f.layers[1].objects[0].polyline.push({x:-8*tw,y:3*th},{x:-8*tw,y:2*th}),/crosses relay|repeats/);
fail('reject duplicate placement',f=>f.layers[2].objects.push(f.layers[2].objects[0]),/Duplicate placement/);
fail('reject path overlap',f=>f.layers[2].objects[0].y=th,/overlaps/);
fail('reject Relay overlap',f=>f.layers[2].objects.push(point('illegal',1,3)),/overlaps/);
fail('reject rotated placement',f=>f.layers[2].objects[0].rotation=90,/transformed/);
fail('reject unknown lane',f=>f.layers[3].objects[0].properties[0].value='west',/Unknown lane/);
fail('reject duplicate arrival identity',f=>f.layers[3].objects[1].name=f.layers[3].objects[0].name,/unique named/);
fail('reject reserved defender identity',f=>f.layers[3].objects[0].name='alpha',/unique named/);
fail('reject wrong ingress',f=>f.layers[3].objects[0].x-=tw,/at its lane entry/);
fail('reject invalid schedule',f=>f.layers[3].objects[0].properties[1].value=-1,/Invalid arrival/);
fail('reject off-tick schedule',f=>f.layers[3].objects[0].properties[1].value=55,/Invalid arrival/);
fail('reject oversized map',f=>{f.width=50;f.height=21},/Invalid grid dimensions/);
fail('reject unknown archetype',f=>f.layers[3].objects[0].properties[3].value='dragon',/Invalid arrival/);
fail('reject object template',f=>f.layers[1].objects[0].template='bad.tx',/transformed/);
fail('reject duplicate property',f=>f.properties.push(f.properties[0]),/Duplicate custom property/);
if(process.argv.includes('--write-fixture')){
  // For designer handoff: unique IDs and real pixel coordinates valid in Tiled JSON.
  let oid=1;
  fixture.layers.forEach((l,i)=>{l.id=i+1;l.visible=true;l.opacity=1;l.x=0;l.y=0;l.draworder='topdown';l.objects?.forEach(o=>{o.id=oid++;o.visible=true;o.width??=0;o.height??=0;})});
  fixture.nextlayerid=fixture.layers.length+1;fixture.nextobjectid=oid;fixture.tilesets=[];
  fixture.layers=fixture.layers.filter(l=>l.name!=='Decoration');
  writeFileSync(new URL('./v1-geometry-example.tmj',import.meta.url),JSON.stringify(fixture,null,2)+'\n');
}
console.log('PASS '+n+' offline adapter checks');
