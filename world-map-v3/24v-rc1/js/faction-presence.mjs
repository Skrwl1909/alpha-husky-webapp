/* Shattered Front: a presentation of server-confirmed sector facts only.
   The existing projected strips are physical hardware, not hit shapes.
   No screen-sized icons, rings, territory outlines or world labels. */
import {neutralMapTone as neutral} from './shattered-front.js?v=hybrid-front-v1';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const validColor=x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x);
const canonical=Object.freeze(['echo_wardens','inner_howl','pack_burners','rogue_byte']);
const known=id=>canonical.includes(id);
export function presencePlan(row) {
 if(!row?.confirmed||!['neutral','building','threshold','contested','controlled'].includes(row.state))return null;
 const owner=known(row.ownerId)&&validColor(row.ownerColor)?{id:row.ownerId,color:row.ownerColor}:null;
 const votes=(Array.isArray(row.participants)?row.participants:[]).filter(v=>known(v?.id)&&validColor(v.color)&&[1,2].includes(v.count));
 const unique=[...new Map(votes.map(v=>[v.id,v])).values()].sort((a,b)=>canonical.indexOf(a.id)-canonical.indexOf(b.id));
 let channels=[];
 // Distinct physical hardware segments. The exact tally is only in Places
 // and Intel; no numerical badge is composed into the world.
 if(row.state==='contested'){
  // All participating factions occupy equal lengths. A retained contested
  // state without a participant also has a neutral split, never a fake owner.
  const colors=unique.length>1?unique.map(v=>v.color):unique.length?[unique[0].color,neutral]:[neutral,neutral];
  channels=colors.map((color,i)=>({color,start:(i+.12)/colors.length,end:(i+.80)/colors.length}));
 }else if(row.state==='building'&&unique.length===1&&unique[0].count===1){
  channels=[{color:unique[0].color,start:.12,end:.51}];
 }else if(row.state==='threshold'&&unique.length===1&&unique[0].count===2){
  channels=[{color:unique[0].color,start:.06,end:.43},{color:unique[0].color,start:.56,end:.94}];
 }
 if(!owner&&!channels.length)return null;
 return {owner,channels,state:row.state,participants:unique};
}

const hardwareCache=new WeakMap();
export function groupedHardware(frame,layers){
 if(!layers||!frame?.pins)return {};
 if(hardwareCache.has(layers))return hardwareCache.get(layers);
 const groups=Object.fromEntries(Object.keys(frame.pins).map(k=>[k,[]]));
 const ar=frame.size[1]/frame.size[0];
 // Existing pre-projected, ray-visibility-tested line segments; each
 // midpoint lies within .020 atlas widths of its own landmark anchor.
 for(const layer of layers)for(let i=0;i<layer.length;i+=4){
  const x=layer[i]*1e-5,y=layer[i+1]*1e-5,u=layer[i+2]*1e-5,v=layer[i+3]*1e-5;
  let id=null,d=.023;
  for(const [key,p] of Object.entries(frame.pins)){
   const dist=Math.hypot((x+u)*.5-p[0],((y+v)*.5-p[1])*ar);
   if(dist<d){d=dist;id=key;}
  }
  if(id)groups[id].push([x,y,u,v,Math.hypot(u-x,(v-y)*ar)]);
 }
 hardwareCache.set(layers,groups);
 return groups;
}
function pathParts(ctx,lines,range,view){
 const total=lines.reduce((sum,l)=>sum+l[4],0);
 if(total<=0)return 0;
 const lo=range.start*total,hi=range.end*total;
 let offset=0,n=0;
 ctx.beginPath();
 for(const [x,y,u,v,length] of lines){
  const start=Math.max(lo,offset),end=Math.min(hi,offset+length);
  if(end>start&&length>0){
   const a=(start-offset)/length,b=(end-offset)/length;
   ctx.moveTo(view.x+(x+(u-x)*a)*view.width,view.y+(y+(v-y)*a)*view.height);
   ctx.lineTo(view.x+(x+(u-x)*b)*view.width,view.y+(y+(v-y)*b)*view.height);
   n++;
  }
  offset+=length;
 }
 return n;
}
const decalSrc=Object.freeze(Object.fromEntries(canonical.map(id=>[id,new URL('../images/faction-presence/'+id+'_v1_plaque_256.webp',import.meta.url).href])));
const decals=new Map();
const crops={inner_howl:[68,31,120,191],rogue_byte:[27,20,197,213],echo_wardens:[33,24,190,201],pack_burners:[37,23,181,202]};
function decal(id){
 if(!decals.has(id)){
  // Loaded only when the server confirms this exact resolved owner.
  const image=new Image();image.decoding='async';image.src=decalSrc[id];decals.set(id,image);
 }
 const image=decals.get(id);
 return image?.complete&&image.naturalWidth?image:null;
}
// Surface coordinates come from the existing Shattered Front geometry:
// tools/living-frontier/geometry.patch + tools/world-continuity-v2/project_landmarks.py.
// Each is a plane on a structure, never an offset above a mobile touch point.
const surfaces={
 // The open equipment disc is not the mast; only use when visible material
 // near that disc was present in the authored ray-tested light projection.
 signal_recovery:{anchor:[33,32,21.15],plates:[{at:[39,29,6.63],w:7.3,h:7.3,round:true}],mark:[39,29,6.64],w:4.8,h:4.8},
 recon_outpost:{anchor:[19,-82,15.16],plates:[{at:[19,-82,12.18],w:10.2,h:10.2,round:true}],mark:[19,-83.0,12.20],w:6.6,h:6.0},
 // Three real cargo boxes. Paint the roofs; leave the signal rail apron
 // independent. The middle box can carry the confirmed owner's stencil.
 supply_approach:{anchor:[71,-94,9.16],plates:[62,68,74].map(x=>({at:[x,-90.8,7.19],w:5.05,h:3.0})),mark:[68,-90.8,7.20],w:4.8,h:2.7},
 defense_line:{anchor:[86,-22,15.16],plates:[{at:[79,-27,13.65],w:4.55,h:4.55},{at:[93,-27,13.65],w:4.55,h:4.55}],mark:[79,-27,13.66],w:4.35,h:4.35},
};
function polygonContains(p,poly){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const [x,y]=poly[i],[u,v]=poly[j];
  if((y>p[1])!==(v>p[1])&&p[0]<(u-x)*(p[1]-y)/(v-y)+x)inside=!inside;
 }
 return inside;
}
function surfaceProjector(target,frame,view,pitch,spec){
 const a=frame.angle*Math.PI/180,e=pitch*Math.PI/180,span=frame.relativeWidth*frame.projectionWidth;
 const orthoH=span*frame.size[1]/frame.size[0],sx=view.width/span,sy=view.height/orthoH;
 return p=>{
  // Source world layout's locked_horizons transform (unchanged).
  const dx=(p[0]-spec.anchor[0])*.88,dy=p[1]-spec.anchor[1],dz=(p[2]-spec.anchor[2])*1.05;
  return [target.pin[0]+(dx*Math.cos(a)+dy*Math.sin(a))*sx,
   target.pin[1]+((dx*Math.sin(a)-dy*Math.cos(a))*Math.sin(e)-dz*Math.cos(e))*sy];
 };
}
function surfaceMount(target,project,at,w,h,round=false){
 const [x,y,z]=at,hw=w/2,hh=h/2;
 const p=project([x-hw,y-hh,z]),q=project([x+hw,y-hh,z]),r=project([x-hw,y+hh,z]);
 const fourth=[q[0]+r[0]-p[0],q[1]+r[1]-p[1]],center=project(at);
 // Rounded caps are checked on their perimeter, not the larger bounding
 // square. Every visible point is inside the actual architecture safety clip.
 const test=round?Array.from({length:8},(_,i)=>project([x+hw*Math.cos(i*Math.PI/4),y+hh*Math.sin(i*Math.PI/4),z])):[p,q,r,fourth];
 if(!test.every(v=>polygonContains(v,target.poly)))return null;
 return {p,q,r,center};
}
function localSurfaceVisible(mount,lines,view,limit){
 return lines.some(([x,y,u,v])=>Math.hypot(view.x+(x+u)*.5*view.width-mount.center[0],view.y+(y+v)*.5*view.height-mount.center[1])<limit);
}
function withSurface(ctx,mount,draw){
 const {p,q,r}=mount,ux=q[0]-p[0],uy=q[1]-p[1],vx=r[0]-p[0],vy=r[1]-p[1];
 if(Math.abs(ux*vy-uy*vx)<5)return false;
 ctx.save();ctx.transform(ux,uy,vx,vy,p[0],p[1]);draw();ctx.restore();return true;
}
function paintOwnerSurfaces(ctx,plan,target,frame,view,pitch,light,lines){
 const spec=surfaces[target.id];
 if(!plan.owner||!spec||target.occluded||!target.poly?.length||!frame.relativeWidth||!frame.projectionWidth)return 0;
 const project=surfaceProjector(target,frame,view,pitch,spec);
 const at=[...spec.mark];
 // Select the nearer existing defense tower. No billboard rotation.
 if(target.id==='defense_line'&&Math.sin(frame.angle*Math.PI/180)>0)at[0]=93;
 let plates=0;
 for(const s of spec.plates){
  const mount=surfaceMount(target,project,s.at,s.w,s.h,s.round);
  // Require a visible authored strip on or near the plane, especially
  // for the tiny signal equipment panel hidden beneath the mast.
  if(!mount||!localSurfaceVisible(mount,lines,view,Math.hypot(mount.q[0]-mount.p[0],mount.q[1]-mount.p[1])*1.7))continue;
  if(withSurface(ctx,mount,()=>{
   ctx.beginPath();if(s.round)ctx.ellipse(.5,.5,.5,.5,0,0,Math.PI*2);else ctx.rect(0,0,1,1);
   ctx.fillStyle=plan.owner.color;
   // Opaque pigment colour, not a bright emissive screen. Darkening the
   // metal and retaining its texture distinguishes settled control.
   ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.48-.12*light;ctx.fill();
   ctx.globalCompositeOperation='color';ctx.globalAlpha=.82-.08*light;ctx.fill();
  }))plates++;
 }
 const mount=surfaceMount(target,project,at,spec.w,spec.h);
 if(!plates||!mount||!localSurfaceVisible(mount,lines,view,Math.hypot(mount.q[0]-mount.p[0],mount.q[1]-mount.p[1])*2.0))return 0;
 const image=decal(plan.owner.id);
 if(!image)return 0;
 const [cx,cy,cw,ch]=crops[plan.owner.id];
 // Preserve the authentic crop's aspect in the authored physical plane.
 const ratio=(cw/ch)/(spec.w/spec.h),dw=Math.min(1,ratio),dh=Math.min(1,1/ratio);
 return withSurface(ctx,mount,()=>{
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.94-.17*light;
  ctx.drawImage(image,cx,cy,cw,ch,(1-dw)/2,(1-dh)/2,dw,dh);
 })?1:0;
}

export function paintFactionPresence(ctx,targets,frame,view,{light,territory,presenceLights,meta,clipLandmark}){
 const result={sectors:0,hardware:0,decals:0};
 if(!presenceLights||!Array.isArray(territory)||!territory.length)return result;
 const groups=groupedHardware(frame,presenceLights),night=clamp(light,0,1);
 const plans=new Map(territory.map(row=>[row.id,presencePlan(row)]));
 for(const target of [...targets].sort((a,b)=>b.depth-a.depth)){
  const plan=plans.get(target.id),lines=groups[target.id]||[];
  if(!plan||!target.poly?.length||!lines.length)continue;
  const [left,top,right,bottom]=target.bbox,w=right-left,h=bottom-top;
  if(w<4||h<4||right<0||left>view.viewportWidth||bottom<0||top>view.viewportHeight)continue;
  // Recolour the actual equipment material, not the approximate hit hull.
  // The whole path is ray-visible and camera-projected; every interval is
  // separated by an unpainted gap. The silhouette is only a safety clip.
  const thick=clamp(view.width/(frame.relativeWidth*frame.projectionWidth)*1.35,.8,3.4);
  if(!target.occluded){
   ctx.save();clipLandmark(ctx,target);
   ctx.lineCap='butt';ctx.lineJoin='round';
   if(plan.owner){
    // The pigment pass has no luminous core; don't encode settled control
    // as the same pair of energized hardware strips as a threshold.
    const interval={start:.18,end:.72};
    const n=pathParts(ctx,lines,interval,view);
    if(n){
     ctx.strokeStyle=plan.owner.color;ctx.lineWidth=thick*1.85;
     ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.68-.16*night;ctx.stroke();
     ctx.globalCompositeOperation='color';ctx.globalAlpha=.80-.05*night;ctx.stroke();
     result.hardware+=n;
    }
    ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
    result.decals+=paintOwnerSurfaces(ctx,plan,target,frame,view,meta.camera.pitch,night,lines);
   }
   for(const range of plan.channels){
    if(!pathParts(ctx,lines,range,view))continue;
    // Local coloured reflection directly beneath each active strip.
    // Preserve existing diffuse texture; no tint extending over the site.
    ctx.globalCompositeOperation='color';
    ctx.globalAlpha=.97-.10*night;ctx.strokeStyle=range.color;ctx.lineWidth=thick*2.35;ctx.stroke();
    ctx.globalCompositeOperation='source-over';
   }

   ctx.restore();
  }
  // The ray-tested fragments remain visible even where the landmark's
  // original anchor is occluded. Only the thin live emission may show
  // there; no pigment is projected through foreground stone.
  ctx.save();ctx.lineCap='butt';ctx.lineJoin='round';
  for(const range of plan.channels){
   const n=pathParts(ctx,lines,range,view);if(!n)continue;
   ctx.globalAlpha=.93-.09*night;
   ctx.strokeStyle=range.color;ctx.lineWidth=thick*.90;ctx.stroke();result.hardware+=n;
  }
  ctx.restore();
  result.sectors++;
 }
 return result;
}
