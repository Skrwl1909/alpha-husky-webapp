#!/usr/bin/env node
/** Bootstraps an editable Tiled file from an existing canonical map. Offline only. */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { convertTiledDefenseMap } from './tiled-defense-export.mjs';

const cmp=(a,b)=>a<b?-1:a>b?1:0;
const props=(obj)=>Object.entries(obj).map(([name,value])=>({name,type:typeof value==='number'?'int':'string',value}));
export function bootstrapTiledMap(map,tileSize=32){
  if(!Number.isInteger(tileSize)||tileSize<8||tileSize>128)throw Error('Tile size must be 8–128');
  // Subset only. Reject everything else rather than silently losing an engine feature.
  const allowed=new Set(['id','cols','rows','relay','integrity','placementCells','paths','arrivals','artKey']);
  for(const k of Object.keys(map))if(!allowed.has(k))throw Error('Unrecognized canonical map property: '+k);
  let objectId=1;
  const mid=n=>(n+0.5)*tileSize;
  const object=(name,x,y,rest)=>({id:objectId++,name,x,y,width:0,height:0,visible:true,rotation:0,...rest});
  const point=(name,at,custom)=>object(name,mid(at.c),mid(at.r),{point:true,...(custom?{properties:props(custom)}:{})});
  const relay=[point('relay',map.relay)];
  const paths=Object.entries(map.paths).map(([lane,cells])=>{
    if(cells.length<2)throw Error('Need at least two path cells: '+lane);
    const [first]=cells;const polyline=[];
    const sign= (a,b)=>[b.c-a.c,b.r-a.r].join(',');
    for(let i=0;i<cells.length;i++){
      const c=cells[i];
      if(i!==0&&i!==cells.length-1&&sign(cells[i-1],c)===sign(c,cells[i+1])) continue;
      polyline.push({x:(c.c-first.c)*tileSize,y:(c.r-first.r)*tileSize});
    }
    return object(lane,mid(first.c),mid(first.r),{polyline});
  });
  const placements=[];
  const cells=[...map.placementCells].sort((a,b)=>a.r-b.r||a.c-b.c);
  for(let i=0;i<cells.length;){
    const first=cells[i];let end=i+1;
    while(end<cells.length&&cells[end].r===first.r&&cells[end].c===cells[end-1].c+1)end++;
    placements.push(object('placement',first.c*tileSize,first.r*tileSize,{width:(end-i)*tileSize,height:tileSize}));
    i=end;
  }
  const arrivals=map.arrivals.map(({id,lane,atMs,wave,kind})=>point(id,map.paths[lane][0],{lane,atMs,wave,kind}));
  const layers=[['Relay',relay],['Paths',paths],['Placement',placements],['Arrivals',arrivals]].map(([name,objects],i)=>({id:i+1,name,type:'objectgroup',visible:true,opacity:1,x:0,y:0,draworder:'topdown',objects}));
  const tiled={type:'map',orientation:'orthogonal',infinite:false,width:map.cols,height:map.rows,tilewidth:tileSize,tileheight:tileSize,renderorder:'right-down',version:'1.10',tiledversion:'1.12.2',properties:props({id:map.id,integrity:map.integrity,...(map.artKey===undefined?{}:{artKey:map.artKey})}),layers,tilesets:[],nextlayerid:5,nextobjectid:objectId};
  // Reject accidental changes in dimensions, exact path cells/order, schedule or metadata.
  const restored=convertTiledDefenseMap(tiled);
  const normalize=m=>({...m,placementCells:[...m.placementCells].sort((a,b)=>a.r-b.r||a.c-b.c),arrivals:[...m.arrivals].sort((a,b)=>a.atMs-b.atMs||a.wave-b.wave||cmp(a.id,b.id))});
  const stable=v=>{
    if(Array.isArray(v))return v.map(stable);
    if(v!==null&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])]));
    return v;
  };
  if(JSON.stringify(stable(normalize(map)))!==JSON.stringify(stable(restored)))throw Error('Canonical roundtrip changed data');
  return tiled;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
  const [,,input,output]=process.argv;
  if(process.argv.length!==4){console.error('Usage: node defense-map-to-tiled.mjs <canonical.json> <new-map.tmj>');process.exitCode=2;}
  else try{
    writeFileSync(output,JSON.stringify(bootstrapTiledMap(JSON.parse(readFileSync(input,'utf8'))),null,2)+'\n',{flag:'wx'});
    console.log('Bootstrapped Tiled authoring map with exact canonical roundtrip: '+output);
  }catch(e){console.error(e.message);process.exitCode=1;}
}
