#!/usr/bin/env node
/** Offline-only Tiled JSON -> Alpha Husky DefenseMap. No dependency, no browser imports. */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const assert = (value, message) => { if (!value) throw new Error(message); };
const finite = Number.isFinite;
const positiveInt = n => Number.isSafeInteger(n) && n > 0;
const nonnegativeInt = n => Number.isSafeInteger(n) && n >= 0;
const id = s => typeof s === 'string' && /^[a-zA-Z0-9_-]+$/.test(s) && s.length<=96 && !['__proto__','prototype','constructor'].includes(s);
const key = p => p.c+','+p.r;
const dist = (a,b) => Math.abs(a.c-b.c)+Math.abs(a.r-b.r);
const kinds = new Set(['runner','skirmisher','disruptor','bulwark']);
const props = (obj={}) => {
  const p = Object.create(null);
  for (const entry of obj.properties ?? []) {
    assert(typeof entry?.name==='string', 'Invalid custom property name');
    assert(!Object.hasOwn(p,entry.name),'Duplicate custom property '+entry.name);
    p[entry.name] = entry.value;
  }
  return p;
};

export function convertTiledDefenseMap(source) {
  assert(source?.type==='map' && source.orientation==='orthogonal' && source.infinite===false,'Use a finite orthogonal Tiled map');
  const cols=source.width, rows=source.height, tw=source.tilewidth, th=source.tileheight;
  assert([cols,rows,tw,th].every(positiveInt) && cols>=3 && rows>=3 && cols*rows<=1000, 'Invalid grid dimensions (3×3 minimum, 1000 cells maximum)');
  const p=props(source);
  assert(id(p.id), 'Map custom property id required (ASCII identifier)');
  assert(positiveInt(p.integrity), 'Map custom property integrity must be a positive integer');
  if (p.artKey!==undefined) assert(id(p.artKey), 'Invalid map artKey; use an approved resource identifier, not a filename/URL');

  const get = name => {
    const layers=source.layers.filter(layer=>layer.name===name);
    assert(layers.length===1,'Required unique top-level layer '+name);
    const l=layers[0];
    assert(l.type==='objectgroup'&&Array.isArray(l.objects),'Layer '+name+' must be an object layer');
    assert(!(l.offsetx||l.offsety||l.x||l.y||l.parallaxx!==undefined&&l.parallaxx!==1||l.parallaxy!==undefined&&l.parallaxy!==1),'Unsupported layer transform: '+name);
    for (const o of l.objects) {
      assert(finite(o.x)&&finite(o.y)&&!(o.rotation||o.gid||o.template), 'Unsupported transformed/tile/template object in '+name);
    }
    return l.objects;
  };
  assert(Array.isArray(source.layers),'Invalid Tiled layers');
  const inside = cell => nonnegativeInt(cell.c)&&nonnegativeInt(cell.r)&&cell.c<cols&&cell.r<rows;
  const center = (x,y,name) => {
    assert(finite(x)&&finite(y),'Invalid coordinate: '+name);
    const cell={c:x/tw-0.5,r:y/th-0.5};
    assert(inside(cell),'Non-centered or out-of-bounds cell: '+name+' ('+x+','+y+')');
    return cell;
  };
  const relays=get('Relay');
  assert(relays.length===1&&relays[0].point===true,'Relay layer requires exactly one point object');
  const relay=center(relays[0].x,relays[0].y,'Relay');

  const paths=Object.create(null), pathCells=new Set();
  for(const o of get('Paths')){
    assert(id(o.name)&&!Object.hasOwn(paths,o.name),'Missing or duplicate path name');
    assert(Array.isArray(o.polyline)&&o.polyline.length>=2,'Path '+o.name+' needs a polyline with two or more distinct vertices');
    const verts=o.polyline.map(v=>center(o.x+v.x,o.y+v.y,'Path '+o.name));
    const cells=[verts[0]];
    for(let i=1;i<verts.length;i++){
      const a=verts[i-1],b=verts[i];
      assert((a.c===b.c)!==(a.r===b.r),'Path '+o.name+' contains diagonal or zero-length segment');
      for(let j=1;j<=dist(a,b);j++)cells.push({c:a.c+Math.sign(b.c-a.c)*j,r:a.r+Math.sign(b.r-a.r)*j});
    }
    assert(dist(cells.at(-1),relay)===1,'Path '+o.name+' must end orthogonally adjacent to relay');
    const routeKeys=new Set();
    for(const cell of cells){
      const k=key(cell);
      assert(k!==key(relay)&&!routeKeys.has(k),'Path '+o.name+' crosses relay or repeats a cell');
      routeKeys.add(k);pathCells.add(k);
    }
    paths[o.name]=cells;
  }
  assert(Object.keys(paths).length>0,'At least one route required');

  const placement=new Map();
  const put=(cell)=>{
    assert(inside(cell),'Placement outside grid');
    const k=key(cell);
    assert(k!==key(relay)&&!pathCells.has(k),'Placement overlaps relay/path at '+k);
    // A repeated cell is almost always an authoring mistake; reject rather than silently fix it.
    assert(!placement.has(k),'Duplicate placement cell '+k);
    placement.set(k,cell);
  };
  for(const o of get('Placement')){
    if(o.point===true){put(center(o.x,o.y,'Placement'));continue;}
    assert(!o.polyline&&!o.polygon&&!o.ellipse&&!o.text,'Placement must be points or cell-aligned rectangles');
    const x=o.x/tw, y=o.y/th, w=o.width/tw, h=o.height/th;
    assert(nonnegativeInt(x)&&nonnegativeInt(y)&&positiveInt(w)&&positiveInt(h)&&x+w<=cols&&y+h<=rows,'Invalid placement rectangle');
    for(let r=y;r<y+h;r++)for(let c=x;c<x+w;c++)put({c,r});
  }
  assert(placement.size>0,'At least one placement cell required');
  const placementCells=[...placement.values()].sort((a,b)=>a.r-b.r||a.c-b.c);

  const arrivalIds=new Set(["alpha","ally-02","pet:siege-defense-pup"]), arrivals=[];
  for(const o of get('Arrivals')){
    const q=props(o);
    assert(o.point===true&&id(o.name)&&!arrivalIds.has(o.name),'Arrivals require unique named point objects');
    assert(typeof q.lane==='string'&&Object.hasOwn(paths,q.lane),'Unknown lane in '+o.name);
    assert(nonnegativeInt(q.atMs)&&q.atMs%100===0&&positiveInt(q.wave)&&kinds.has(q.kind),'Invalid arrival properties in '+o.name);
    assert(key(center(o.x,o.y,'Arrival '+o.name))===key(paths[q.lane][0]),'Arrival '+o.name+' must lie at its lane entry');
    arrivalIds.add(o.name);arrivals.push({id:o.name,lane:q.lane,atMs:q.atMs,wave:q.wave,kind:q.kind});
  }
  assert(arrivals.length>0,'Arrival schedule missing');
  arrivals.sort((a,b)=>a.atMs-b.atMs||a.wave-b.wave||(a.id<b.id?-1:a.id>b.id?1:0));
  return {id:p.id,cols,rows,relay,integrity:p.integrity,placementCells,paths,arrivals,...(p.artKey===undefined?{}:{artKey:p.artKey})};
}

if(process.argv[1] && fileURLToPath(import.meta.url)===process.argv[1]){
  const [, , from,to]=process.argv;
  if(process.argv.length!==4){
    console.error('Usage: node tiled-defense-export.mjs <map.tmj|.json> <defense-map.json>');
    process.exitCode=2;
  } else {
    try{
      assert(!['.tmx'].some(ext=>from.toLowerCase().endsWith(ext)),'Export as Tiled JSON first');
      assert(from!==to,'Never overwrite the editor file');
      // Refuse clobbering an existing output (manual reviewed copy then replacement).
      writeFileSync(to,JSON.stringify(convertTiledDefenseMap(JSON.parse(readFileSync(from,'utf8'))),null,2)+'\n',{flag:'wx'});
      console.log('Exported validated map to '+to);
    } catch(err){console.error(err.message);process.exitCode=1;}
  }
}
