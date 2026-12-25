/* A parameterised version of the accepted V3 bounded-memory atlas. No game API. */
import {loadImage as image} from './resource.js';
import {atlasViewport} from './viewport-projection.mjs?v=2';
import {cameraComposition,detailCache,lightingTiles,nearWeight} from './near-lod.mjs?v=1';
import {actorAt,effectAt} from './activities.js';
import {drawActor} from './actor-visual.js';
import {paintLandmarkLights,openArchitecturalLightPaths} from './landmark-light.mjs?v=4';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t,wrap=a=>(a%360+360)%360;
const regionalLighting=new Set(['citadel','blackglass_reach','iron_march','locked_horizons']);
const colorBy={cyan:'#6ccde2',amber:'#ecac66',violet:'#9286cf',red:'#bd4d40'};
export async function atlasRenderer(canvas,meta,frames,base,metrics){
 const url=p=>new URL(p,base).href;
 const ctx=canvas.getContext('2d',{alpha:true,desynchronized:true});if(!ctx)throw Error('Canvas2D unavailable');
 const art=document.createElement('canvas'),artCtx=art.getContext('2d',{alpha:true});let artKey='',gestureKey='',intel=null,territory=[],territoryRevision=0,nativeOverlay=null,nativePresentation=false,strategicPresentation=false;
 // 24 physically rendered angles resident in two compact sheets. HQ frames are
 // fetched only after the angle settles; never repeatedly decode during a drag.
 const cache=new Map(),loading=new Map(),retryAfter=new Map();let current=0,desired=0,w=320,h=700,pr=1,scale=1,offx=0,offy=0,active=true;
 let sheet=null,sheetNight=null,md=null,stableAt=performance.now(),lastDesired=0,actualLoads=0;
 // Reuse matched HQ/gesture handoff only for packs that share exact projection.
 const coherent=['citadel-continuous-v1','shared-world-continuity-v2'].some(pack=>base.pathname.endsWith('/'+pack+'/'));
 let landmarkLights=null,presenceLights=null,landmarksStarted=false,landmarkTimer=0;
 const landmarkAbort=new AbortController();
 function startLandmarks(){
  if(landmarksStarted||!regionalLighting.has(meta.livingLandmarks))return;
  landmarksStarted=true;
  // Draw the map first. Optional decorative projections never compete with the
  // initial terrain requests, and do not include the other regions' data.
  landmarkTimer=setTimeout(async()=>{
   if(!active)return;
   try{
    const response=await fetch(new URL('./landmark-data/'+meta.livingLandmarks+'.json?v=1',import.meta.url),{signal:landmarkAbort.signal});
    const rows=response.ok?await response.json():null;
    if(active&&Array.isArray(rows)&&rows.length===frames.length&&rows.every(pose=>
     Array.isArray(pose)&&pose.length===5&&pose.every(line=>Array.isArray(line)&&line.length%4===0&&line.length<400&&line.every(Number.isFinite)))){
      landmarkLights=nativePresentation?openArchitecturalLightPaths(rows):rows;
      if(nativePresentation&&regionalMotion&&regionName==="locked_horizons")presenceLights=rows;
    }
   }catch{}
  },220);
 }
 let handoffAt=0,wasInteractive=false,heldIndex=-1,heldQuality=0,previousQuality=1,qualityArt=null,qualityCtx=null;
 // Decode before admitting the tile, so the first crossfade paint is not
 // also responsible for a cold WebP decode on supported WebViews.
 const details=detailCache({load:async file=>{
  const tile=await image(url(file));
  if(typeof tile.decode==='function')await tile.decode();
  return tile;
 }});
 let heading=0,lastWarm=null,lastMoveLoad=0,lastNearLoad=0;
 const reducedData=navigator.connection?.saveData===true;
 const regionName=meta.livingLandmarks;
 const regionalMotion=base.pathname.endsWith('/shared-world-continuity-v2/')&&regionalLighting.has(regionName);
 const regionSheets=new Map(),regionLoading=new Set(),regionFailed=new Set();
 const warmAllowed=coherent&&!reducedData&&(navigator.deviceMemory??4)>2&&!/^(slow-2g|2g)$/.test(navigator.connection?.effectiveType||'');
 const indexAt=i=>(i+frames.length)%frames.length;
 const relativeZoom=state=>state.zoom/Math.min(meta.territory?1.15:1.02,h/w*1.01);
 function loadRegionSheet(kind){
  if(!regionalMotion||!warmAllowed||regionSheets.has(kind)||regionLoading.has(kind)||regionFailed.has(kind))return;
  regionLoading.add(kind);
  image(url(regionName+'-motion-region-v1-'+kind+'.webp')).then(async im=>{
   if(typeof im.decode==='function')await im.decode();
   if(active&&im.naturalWidth===1536&&im.naturalHeight===1152){regionSheets.set(kind,im);gestureKey='';artKey='';}
  }).catch(()=>regionFailed.add(kind)).finally(()=>regionLoading.delete(kind));
 }
 function paintRegional(f,light,opacity){
  const day=regionSheets.get('day'),night=regionSheets.get('night');
  if(!f.detail||!opacity||(light<=.025?!day:light>=.975?!night:!day||!night))return false;
  const [l,t,r,b]=f.detail.box,ih=scale*f.size[1]/f.size[0];
  const dest=[offx+scale*l,offy+ih*t,scale*(r-l),ih*(b-t)];
  const draw=im=>ctx.drawImage(im,(current%6)*256,Math.floor(current/6)*288,256,288,...dest);
  ctx.save();ctx.globalAlpha=opacity;
  if(light>=.975)draw(night);else{draw(day);if(light>.025){ctx.globalAlpha=opacity*light;draw(night);}}
  ctx.restore();return true;
 }
 function paintInset(f,entries,light,opacity){
  const [l,t,r,b]=f.detail.box,ih=scale*f.size[1]/f.size[0],rect=[offx+scale*l,offy+ih*t,scale*(r-l),ih*(b-t)];
  ctx.save();ctx.globalAlpha=opacity;
  ctx.drawImage(entries[0].image,...rect);
  if(entries[1]){ctx.globalAlpha=opacity*light;ctx.drawImage(entries[1].image,...rect);}
  ctx.restore();
 }
 const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v)};
 function prune(){while(cache.size>2){const k=[...cache.keys()].find(k=>k!==current&&k!==desired&&k!==indexAt(current+heading));if(k===undefined){const other=[...cache.keys()].find(k=>k!==current&&k!==desired);if(other===undefined)break;cache.delete(other)}else cache.delete(k)}}
 function night(index,entry){if(entry.night||entry.loadingNight||(entry.retryNightAt||0)>performance.now())return;entry.loadingNight=true;image(url(frames[index].nightFile)).then(i=>{entry.loadingNight=false;if(active&&cache.get(index)===entry){entry.night=i;artKey=''}}).catch(()=>{entry.loadingNight=false;entry.retryNightAt=performance.now()+15000})}
 async function acquire(index,withNight=false,warm=false){index=(index+frames.length)%frames.length;if(cache.has(index)){let e=cache.get(index);if(withNight)night(index,e);return e}if(loading.has(index))return loading.get(index);if((retryAfter.get(index)||0)>performance.now())throw Error("Atlas view temporarily unavailable");
  actualLoads++;const p=image(url(frames[index].file)).then(i=>{loading.delete(index);retryAfter.delete(index);let e={day:i,night:null};if(active&&(!sheet||index===desired||index===current||(warm&&index===indexAt(current+heading)))){cache.set(index,e);prune();if(withNight&&cache.get(index)===e)night(index,e);artKey=''}return e}).catch(e=>{loading.delete(index);retryAfter.set(index,performance.now()+15000);throw e});loading.set(index,p);return p
 }
 // Begin sheet fetch without delaying the first high-quality frame. The compact
 // pack is decoded once and used for all gestures. A missing pack keeps original HQ fallback.
 const initSheet=async()=>{try{
   const shared=base.pathname.endsWith('/shared-world-continuity-v2/');
   const response=await fetch(url('motion.json'+(shared?'?v=rotation-v1':'')));if(!response.ok)return;
   const info=await response.json();
   if(info.count!==frames.length||!active)return;
   const medium=shared&&!reducedData&&(navigator.deviceMemory??4)>2&&info.detail;
   const variants=medium?[medium,info]:[info];
   for(const variant of variants){
    try{
     const dayImage=await image(url(variant.day));if(!active)return;
     md={...info,...variant};sheet=dayImage;artKey='';gestureKey='';
     metrics.motionTileWidth=md.width;
     try{const nightImage=await image(url(variant.night));if(active){sheetNight=nightImage;artKey='';gestureKey=''}}catch{}
     return;
    }catch{if(!active)return;}
   }
 }catch{}};
 if(coherent){await acquire(0,false);void initSheet();}
 else{void initSheet();await acquire(0,false);}
 function drawSheet(src,index,ctx,x,y,dw,dh){const sx=(index%md.columns)*md.width,sy=Math.floor(index/md.columns)*md.height;ctx.drawImage(src,sx,sy,md.width,md.height,x,y,dw,dh)}
 let positions=[];let seed=382,rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<38;i++)positions.push([rand(),rand(),.012+rand()*.025,.5+rand()]);
 function calc(state){
  const f=frames[current],a=f.angle*Math.PI/180,e=meta.camera.pitch*Math.PI/180;
  const panRight=state.panX*Math.cos(a)+state.panY*Math.sin(a);
  const panUp=-state.panX*Math.sin(a)*Math.sin(e)+state.panY*Math.cos(a)*Math.sin(e)+state.panZ*Math.cos(e);
  const rect=atlasViewport({width:w,height:h,zoom:state.zoom,panRight,panUp,ortho:meta.camera.ortho,frame:f,center:cameraComposition(f,relativeZoom(state))});
  scale=rect.width;offx=rect.x;offy=rect.y;
 }
 function coord(p){const f=frames[current],r=f.size[1]/f.size[0];return{x:offx+p[0]*scale,y:offy+p[1]*scale*r,z:p[2]}}
 const detailScale=()=>scale/(frames[current].relativeWidth||1);
 function nearest(state){let a=wrap(state.yaw-25);return Math.round(a/(360/frames.length))%frames.length}
 const glowCache=new Map();
 function glow(x,y,size,color,alpha){if(x<-size||x>w+size||y<-size||y>h+size)return;let im=glowCache.get(color);if(!im){im=document.createElement('canvas');im.width=im.height=64;const gx=im.getContext('2d');const g=gx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,color);g.addColorStop(1,'#0000');gx.fillStyle=g;gx.fillRect(0,0,64,64);glowCache.set(color,im)}ctx.globalAlpha=alpha;ctx.drawImage(im,x-size,y-size,size*2,size*2);ctx.globalAlpha=1}
 function paintTerritory(f,interactive){
  if(!f.territory||!territory.length)return;
  const neutral='#8EA6B2';
  for(const s of territory){
   const ring=f.territory[s.id];if(!Array.isArray(ring))continue;
   ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
   for(let i=0;i<ring.length;i++){
    const [a,va]=ring[i],[b,vb]=ring[(i+1)%ring.length];if(!va||!vb)continue;
    const p=coord(a),q=coord(b);ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);
   }
   // All current atlas rings have occluded edges. Tint visible terrain edges,
   // never close a polygon across occluding architecture or paint a fake front.
   const tint=s.ownerTint||(!s.ownerColor?s.windowTint:null);
   if(tint){ctx.globalAlpha=s.confirmed?(s.ownerColor?.15:.10):.07;ctx.lineWidth=8;ctx.strokeStyle=tint;ctx.stroke();ctx.globalAlpha=1;}
   ctx.lineWidth=3;ctx.strokeStyle='#08131de0';ctx.stroke();
   if(s.ownerColor){ctx.globalAlpha=.88;ctx.strokeStyle=s.ownerColor;ctx.lineWidth=2.1;ctx.stroke();ctx.globalAlpha=1;}
   const disputed=s.state==='contested',hasWindow=s.votes>0||disputed;
   if(hasWindow||!s.ownerColor){
    // Multi-faction disputes use one quiet, neutral pattern. Individual
    // participants and counts are in the marker, never a rainbow perimeter.
    ctx.globalAlpha=s.confirmed?(hasWindow?.93:.63):.56;
    ctx.setLineDash(disputed?[3,5]:s.state==='threshold'?[6,3]:hasWindow?[4,4]:[1.2,3.5]);
    ctx.lineWidth=hasWindow?1.65:1.15;
    ctx.strokeStyle=disputed?'#d0dce0':s.windowColor||neutral;ctx.stroke();
   }
   ctx.restore();
   // A tiny, static localized light only for real single-faction activity.
   // Skip during gestures and when the anchor is occluded, uncertain or neutral.
   if(!interactive&&s.confirmed&&s.votes===1&&s.windowColor&&f.pins[s.id]&&f.visiblePins?.[s.id]!==false){
    const q=coord(f.pins[s.id]);glow(q.x,q.y,clamp(detailScale()*.045,12,24),s.windowColor,.10);
   }
  }
 }
 return {kind:'Atlas · '+frames.length+' rendered 3D views',data:meta,setIntel(value){intel=value},setTerritory(value){if(JSON.stringify(value)!==JSON.stringify(territory)){territory=value;territoryRevision++;}},setNativeOverlay(fn){nativeOverlay=typeof fn==='function'?fn:null;},setNativePresentation(enabled){nativePresentation=!!enabled;},setStrategicPresentation(enabled){strategicPresentation=!!enabled;},getFrameState(){const f=frames[current];return f?{frame:f,viewport:{x:offx,y:offy,width:scale,height:scale*f.size[1]/f.size[0],viewportWidth:w,viewportHeight:h},meta}:null},render(state,t,phase,dt,motion,interactive=false){let next=nearest(state);desired=next;
  if(next!==lastDesired){const delta=(next-lastDesired+frames.length)%frames.length;heading=delta<=frames.length/2?1:-1;lastDesired=next;stableAt=performance.now()}
  if(next!==current){
    if(sheet||cache.has(next)){current=next;artKey='';prune()}
    else if(!loading.size){void acquire(next,phase>.025).catch(()=>{})}
  }
  const settled=!interactive&&performance.now()-stableAt>145;
  if(settled&&(!cache.has(current)||(phase>.025&&!cache.get(current).night)))void acquire(current,phase>.025).catch(()=>{});
  // At most one moving full-frame request at a time; choose only the next authored
  // angle (never stretch another angle over the current geometry).
  if(warmAllowed&&sheet&&relativeZoom(state)>=.9&&!regionSheets.size&&!loading.size){
   const time=performance.now(),candidate=indexAt(current+(heading||1));
   if(settled||time-lastMoveLoad>240){
    if(!cache.has(current)){lastMoveLoad=time;void acquire(current,phase>.025).catch(()=>{});}
    else if(!cache.has(candidate)||(phase>.025&&!cache.get(candidate)?.night)){
     lastMoveLoad=time;void acquire(candidate,phase>.025,true).catch(()=>{});
    }
   }
  }
  calc(state);let f=frames[current],im=cache.get(current);
  const light=Math.round(phase*28)/28,ih=scale*f.size[1]/f.size[0];
  const useHQ=!!im&&(!interactive||!sheet);const src=useHQ?im.day:sheet||im?.day;const srcNight=useHQ?(im.night||sheetNight):sheetNight||im?.night;
  let quality=useHQ?1:0;
  if(coherent){
   if(interactive&&!wasInteractive){heldIndex=current;heldQuality=previousQuality;}
   if(heldIndex!==current)heldQuality=0;
   if(interactive&&!heldQuality)handoffAt=0;
   if(interactive&&im&&(light<=.02||im.night)){quality=1;}
   else if(interactive&&heldQuality){quality=heldQuality;}
   else if(!sheet){quality=im?1:0;}
   else if(interactive||!settled||!im||((light>.02)&&!im.night)){quality=0;handoffAt=0;}
   else{handoffAt||=performance.now();quality=motion?Math.round(16*smooth((performance.now()-handoffAt)/235))/16:1;}
   if(!interactive&&wasInteractive&&heldQuality===1&&im){quality=1;handoffAt=performance.now()-235;}
   previousQuality=quality;wasInteractive=interactive;
  }
  metrics.atlasFrames=cache.size;metrics.motionReady=!!sheet;metrics.nightMotionReady=!!sheetNight;metrics.imageLoads=actualLoads;metrics.angle=f.angle;
  const zoom=relativeZoom(state),weight=nearWeight(zoom);
  if(zoom>=.9&&f.detail&&sheet){if(light<.975)loadRegionSheet('day');if(light>.025)loadRegionSheet('night');}
  const keys=lightingTiles(f.detail,light);
  details.protect(zoom>=.72?keys:[]);
  if(zoom>=.77&&keys.length&&(settled||(!interactive&&current===0)||(warmAllowed&&interactive&&performance.now()-stableAt>110&&performance.now()-lastNearLoad>240)))for(const key of keys)if(details.request(key,{estimated:f.detail?.decodedBytes||6*1024*1024}))lastNearLoad=performance.now();
  const entries=weight>0?keys.map(key=>details.get(key)):[];
  const readyNear=entries.length&&entries.every(Boolean);
  // No angle ghosting: only blend actual detail authored for this camera pose.
  const fade=readyNear?Math.round(24*weight*(motion?smooth((performance.now()-Math.max(...entries.map(e=>e.at)))/220):1))/24:0;
  if(readyNear&&warmAllowed&&settled&&zoom>=.95&&performance.now()-stableAt>350){
   const future=frames[indexAt(current+(heading||1))];
   const warm=lightingTiles(future.detail,light)[0];
   if(warm&&warm!==lastWarm&&details.request(warm,{warm:true,estimated:future.detail.decodedBytes||6*1024*1024}))lastWarm=warm;
  }
  metrics.detail=details.stats;
  canvas.dataset.motionSource=quality===1?"exact":(md?.width?String(md.width):"original");
  canvas.dataset.motionPolicy=warmAllowed?"directional":"compact";
  canvas.dataset.regionMotionBytes=String(regionSheets.size*1536*1152*4);
  canvas.dataset.regionMotion=String(light<=.025?regionSheets.has('day'):light>=.975?regionSheets.has('night'):regionSheets.size===2);
  const key=[current,Math.round(offx*2),Math.round(offy*2),Math.round(scale*2),light,coherent?quality:useHQ,!!srcNight,territoryRevision,fade,details.revision,regionSheets.size].join(':');
  if(coherent&&canvas.dataset.citadelTier!==String(quality))canvas.dataset.citadelTier=String(quality);
  if(interactive&&key===gestureKey){metrics.skippedPaints=(metrics.skippedPaints||0)+1;return}
  gestureKey=interactive?key:'';metrics.paints=(metrics.paints||0)+1;if(interactive)metrics.interactivePaints=(metrics.interactivePaints||0)+1;
  ctx.setTransform(pr,0,0,pr,0,0);ctx.clearRect(0,0,w,h);
  if(src){
   const drawArt=(dst)=>{let compact=src===sheet;dst.filter=!srcNight&&light>.02?'brightness('+lerp(1,.44,light).toFixed(3)+') saturate('+lerp(1,.75,light).toFixed(3)+')':'none';
    if(compact)drawSheet(src,current,dst,offx,offy,scale,ih);else dst.drawImage(src,offx,offy,scale,ih);dst.filter='none';
    if(srcNight&&light>.01){dst.globalAlpha=light;if(srcNight===sheetNight)drawSheet(srcNight,current,dst,offx,offy,scale,ih);else dst.drawImage(srcNight,offx,offy,scale,ih);dst.globalAlpha=1}
   };
   const texture=(dst,day,night)=>{
    // Both passes share one camera and matte; pure night draws one texture.
    const draw=t=>{if(t===sheet||t===sheetNight)drawSheet(t,current,dst,offx,offy,scale,ih);else dst.drawImage(t,offx,offy,scale,ih);};
    if(light>=.99&&night){draw(night);return;}
    if(day){
     dst.filter=!night&&light>.02?'brightness('+lerp(1,.44,light).toFixed(3)+') saturate('+lerp(1,.75,light).toFixed(3)+')':'none';
     draw(day);dst.filter='none';
    }
    if(night&&light>.01){dst.globalAlpha=light;draw(night);dst.globalAlpha=1;}
   };
   const drawCoherent=dst=>{
    if(quality===1){texture(dst,im?.day||sheet,im?.night||(!sheetNight?null:sheetNight));return;}
    texture(dst,sheet||im?.day,sheetNight||(!sheet?im?.night:null));
    if(quality===0||!im)return;
    if(light<=.01||light>=.99){
     const exact=light>=.99?im.night:im.day;if(!exact)return;dst.globalAlpha=quality;dst.drawImage(exact,offx,offy,scale,ih);dst.globalAlpha=1;return;
    }
    // Mixed daylight/twilight gets a matched composite, never HQ day + compact night.
    if(!qualityArt){qualityArt=document.createElement('canvas');qualityCtx=qualityArt.getContext('2d',{alpha:true});}
    if(!qualityCtx)return;
    if(qualityArt.width!==canvas.width||qualityArt.height!==canvas.height){qualityArt.width=canvas.width;qualityArt.height=canvas.height;}
    qualityCtx.setTransform(pr,0,0,pr,0,0);qualityCtx.clearRect(0,0,w,h);texture(qualityCtx,im.day,im.night);
    dst.globalAlpha=quality;dst.drawImage(qualityArt,0,0,w,h);dst.globalAlpha=1;
   };
   const stageDraw=coherent?drawCoherent:drawArt;
   // During interaction draw directly, avoiding an extra full-canvas copy each frame.
   // When stationary cache the background and animate the much cheaper overlays.
   if(interactive){stageDraw(ctx);artKey=''}else{
    if(key!==artKey){artKey=key;artCtx.setTransform(pr,0,0,pr,0,0);artCtx.clearRect(0,0,w,h);stageDraw(artCtx)}ctx.drawImage(art,0,0,w,h)
   }
  }
  // Gesture path draws only the terrain. No dozens of glow, actor or snow draws.
  if(fade<.98&&weight>0)paintRegional(f,light,weight);
  if(fade>0){
   paintInset(f,entries,light,fade);
   if(canvas.dataset.closeDetail!=='true')canvas.dataset.closeDetail='true';
   if(canvas.dataset.nearOpacity!==String(fade))canvas.dataset.nearOpacity=String(fade);
  }else if(canvas.dataset.closeDetail){delete canvas.dataset.closeDetail;delete canvas.dataset.nearOpacity;}
  startLandmarks();
  metrics.landmarkStrokes=paintLandmarkLights(ctx,landmarkLights?.[current],{
   x:offx,y:offy,width:scale,height:ih,viewportWidth:w,viewportHeight:h
  },{light,zoom,time:t,motion:motion&&!reducedData,interactive,architectureOnly:nativePresentation});
  // Shattered Front alone restores the approved strategic territory layer.
  if(!nativePresentation||strategicPresentation)paintTerritory(f,interactive);
  if(nativeOverlay)nativeOverlay(ctx,f,{x:offx,y:offy,width:scale,height:ih,viewportWidth:w,viewportHeight:h},{light,zoom,time:t,motion:motion&&!reducedData,interactive,meta,territory,presenceLights:presenceLights?.[current]});
  if(interactive&&sheet){metrics.drawCalls=1;return}
  // Projected local lights and ambient signals correspond to geometry positions.
  for(let i=0;i<f.beacons.length;i++){if(f.visibleBeacons&&!f.visibleBeacons[i])continue;let q=coord(f.beacons[i]),b=meta.beacons[i];glow(q.x,q.y,Math.max(2.0,b.size*detailScale()/meta.camera.ortho*3),colorBy[b.color]||colorBy.cyan,clamp(.35+phase*.35+(motion?.12*Math.sin(t*1.3+i):0),.1,.88))}
  for(let i=0;i<(interactive?0:f.smokes.length);i++){if(f.visibleSmokes&&!f.visibleSmokes[i])continue;let q=coord(f.smokes[i]);for(let n=0;n<4;n++){let k=motion?(t*.09+n*.27)%1:.2;glow(q.x+k*11*state.zoom,q.y-k*27*state.zoom,(3+k*7)*state.zoom,'#79939b',.062*(1-k))}}
  for(let i=0;i<meta.actors.length;i++){let actor=meta.actors[i],route=meta.routes[actor.route];
   const state=intel?.locations[actor.landmark];
   if(actor.landmark==='dead_relay_exchange'&&state?.access==='locked')continue;
   // Purely visual: confirmed mastery makes existing training drills more active.
   const trained=actor.kind==='drill'&&Object.values(intel?.mastery||{}).some(m=>m.stage>=2);
   let a=actorAt(actor,route,t,motion);if(trained)a.gesture*=1.2;let p=f.routes[actor.route],vis=f.visibleRoutes?.[actor.route];if(vis&&!vis[Math.round(a.k*(vis.length-1))])continue;
   let pp=p[a.i],qq=p[a.i+1],q=coord(pp.map((x,j)=>lerp(x,qq[j],a.segmentK)));drawActor(ctx,q,a,clamp(detailScale()/meta.camera.ortho,1.1,7.0),f.angle,phase,w,h);
   if(actor.kind==='courier'&&actor.landmark==='alpha_network_hq'&&a.walk&&intel?.operations?.some(o=>o.missions.some(m=>m.state==='available'))){glow(q.x,q.y,4,'#a6cddd',.22)}
   if(actor.kind==='companion'&&intel?.companion){glow(q.x,q.y-3,clamp(detailScale()/meta.camera.ortho*1.4,3,8),'#a0d6e6',.48)}
  }
  for(let i=0;i<(interactive?0:meta.effects.length);i++){let e=meta.effects[i];if(f.visibleEffects?.[i]===false)continue;let q=coord(f.effects[i]),pulse=effectAt(e.kind,t,i,motion);
   const status=intel?.locations[e.landmark];if(status?.access==='locked')pulse*=.20;
   if(status?.access==='objective')pulse=Math.max(.55,pulse);
   if(e.kind==='dojo'&&Object.values(intel?.mastery||{}).some(m=>m.stage>=2))pulse=Math.max(.45,pulse);if(e.kind==='forge'&&pulse>.65){ctx.fillStyle='#f3c184';ctx.globalAlpha=pulse*.8;for(let k=0;k<3;k++){let d=(t*2.2+k*.37)%1;ctx.fillRect(q.x+(k-1)*state.zoom*d*3,q.y-d*state.zoom*9,1,1)}ctx.globalAlpha=1}glow(q.x,q.y,(2+pulse*(e.kind==='signal'?7:4))*state.zoom,colorBy[e.color]||colorBy.cyan,.12+pulse*.45)}
  if(intel)for(const [id,status] of Object.entries(intel.locations)){
   if(!f.pins[id]||f.visiblePins?.[id]===false)continue;
   const critical=status.score>=100,pressure=status.score>=60,objective=status.access==='objective',fortified=status.tone==='fortified';
   if(!critical&&!pressure&&!objective&&!fortified)continue;
   const q=coord(f.pins[id]);if(q.x<0||q.x>w||q.y<18||q.y>h-18)continue;
   const hue=critical?'#e48976':pressure?'#cdb27e':fortified?'#9fc0af':'#a6dce9';
   const pulse=motion?.5+.5*Math.sin(t*1.8):.5;
   glow(q.x,q.y,clamp(detailScale()*.024,6,14),hue,.18+pulse*.25);
   ctx.strokeStyle=hue;ctx.globalAlpha=.65;ctx.lineWidth=.8;ctx.beginPath();ctx.ellipse(q.x,q.y,clamp(detailScale()*.016,5,11),clamp(detailScale()*.009,3,7),0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
  }
  ctx.fillStyle='#d9e7ec';for(let i=0;i<positions.length;i++){let p=positions[i];if(motion){p[0]=(p[0]+dt*.014+1)%1;p[1]=(p[1]+dt*p[2])%1}ctx.globalAlpha=.18+p[3]*.24;ctx.fillRect(p[0]*w,p[1]*h,Math.max(.65,p[3]*1.12),Math.max(.65,p[3]*1.12))}ctx.globalAlpha=1;metrics.triangles=0;metrics.drawCalls=1;
 },project(p,id){let f=frames[current];return {...coord(f.pins[id]||[.5,.5,0]),occluded:f.visiblePins?.[id]===false}},resize(x,y){w=x;h=y;pr=Math.min(devicePixelRatio||1,1.12,Math.sqrt(650000/(x*y)));canvas.width=Math.round(x*pr);canvas.height=Math.round(y*pr);art.width=canvas.width;art.height=canvas.height;artKey='';gestureKey=''},dispose(){active=false;nativeOverlay=null;clearTimeout(landmarkTimer);landmarkAbort.abort();presenceLights=landmarkLights=null;cache.clear();loading.clear();retryAfter.clear();details.clear();regionSheets.clear();regionLoading.clear();regionFailed.clear();sheet=sheetNight=null;md=null;if(qualityArt){qualityArt.width=qualityArt.height=1;qualityArt=null;qualityCtx=null;}canvas.width=canvas.height=art.width=art.height=1}}
}
