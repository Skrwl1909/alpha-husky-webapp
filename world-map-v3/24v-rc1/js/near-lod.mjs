// One physical projection per angle. Blend LOD only within that projection.
const smooth=t=>{const x=Math.max(0,Math.min(1,t));return x*x*(3-2*x)};
export const nearWeight=ratio=>smooth((ratio-.72)/.27);
export const lightingTiles=(detail,light)=>!detail?[]:
 light<=.025?[detail.file]:light>=.975?[detail.nightFile]:[detail.file,detail.nightFile];

export function cameraComposition(frame,ratio){
 if(!frame.center||!frame.relativeWidth)return frame.center;
 const anchors=Object.values(frame.pins||{});
 if(!anchors.length)return frame.center;
 const avg=n=>anchors.reduce((sum,p)=>sum+p[n],0)/anchors.length;
 const clamp=(n,range)=>Math.max(-range,Math.min(range,n));
 const influence=smooth((ratio-.68)/.25);
 // Slightly more road and foreground, with the landmarks sharing the exact art transform.
 return [frame.center[0]+influence*clamp((avg(0)-frame.center[0])*.6,.028),
         frame.center[1]+influence*clamp((avg(1)-frame.center[1])*.42+.014,.029)];
}

export function detailCache({load,clock=()=>performance.now(),maxBytes=16*1024*1024,maxEntries=3,maxInflight=2}){
 let alive=true, bytes=0, reserved=0, inflight=0, revision=0, sequence=0, pinned=new Set();
 const ready=new Map(), pending=new Map(), cooldown=new Map();
 const size=image=>(image.naturalWidth||image.width)*(image.naturalHeight||image.height)*4;
 function evict(need=0,slots=0){
  while(bytes+need>maxBytes||ready.size+slots>maxEntries){
   const entry=[...ready].filter(([key])=>!pinned.has(key)).sort((a,b)=>a[1].seq-b[1].seq)[0];
   if(!entry)return false;
   ready.delete(entry[0]);bytes-=entry[1].bytes;revision++;
  }
  return true;
 }
 return {
  protect(keys){pinned=new Set(keys);},
  get(key){const entry=ready.get(key);if(entry)entry.seq=++sequence;return entry;},
  request(key,{warm=false,estimated=0}={}){
   if(!alive||!key||ready.has(key)||pending.has(key)||(cooldown.get(key)||0)>clock())return false;
   const reserve=Math.max(0,Number(estimated)||0);
   if(inflight>=maxInflight||(warm&&(inflight||ready.size>=maxEntries||bytes+reserve>maxBytes)))return false;
   if(!evict(reserved+reserve,inflight+1))return false;
   inflight++;reserved+=reserve;
   const p=Promise.resolve().then(()=>load(key));
   pending.set(key,p);
   p.then(image=>{
    reserved-=reserve;
    if(!alive)return;
    if(!pinned.has(key)&&!warm)return;
    const n=size(image);
    if(!(n>0)||n>maxBytes||!evict(n+reserved,inflight))return;
    cooldown.delete(key);
    ready.set(key,{image,bytes:n,at:clock(),seq:++sequence});
    bytes+=n;revision++;
   },()=>{reserved-=reserve;if(alive)cooldown.set(key,clock()+15000);}).finally(()=>{
    inflight--;pending.delete(key);
   });
   return true;
  },
  clear(){alive=false;ready.clear();pending.clear();cooldown.clear();pinned.clear();bytes=0;revision++;},
  get revision(){return revision;},
  get stats(){return {bytes,reserved:alive?reserved:0,entries:ready.size,inflight,revision};}
 };
}
