import * as T from "three";
import {Batch, fitShadowCamera, sunDir, makeCourierCamera, getShadowTex, releaseShadowTexture} from "./cinderComponents.js";

import {point, ROW_WORLD, PITCH, YAW} from "./courierProjection";
const MATERIALS=["frost-deck.webp","relay-steel.webp","frozen-rock.webp"].map(name=>"/images/tactical_ops/courier_spatial_v1/"+name);
const clamp=T.MathUtils.clamp;
function deck(root,texture){
  const batch=new Batch();
  for(let r=0;r<7;r++)for(let c=0;c<10;c++){
    const [x,,z]=point(c,r);
    const x0=x-.491,x1=x+.491,z0=z-ROW_WORLD*.491,z1=z+ROW_WORLD*.491;
    const shade=1-((c*19+r*11)%17)*.008;
    const top=[shade*.94,shade*.98,shade];
    batch.quad([x0,0,z1],[x1,0,z1],[x1,0,z0],[x0,0,z0],[0,1,0],
      [[c/10,(6-r)/7],[(c+1)/10,(6-r)/7],[(c+1)/10,(7-r)/7],[c/10,(7-r)/7]], [top,top,top,top],.38);
  }
  const mat=new T.MeshLambertMaterial({color:0xc5c8ca,map:texture,vertexColors:true});
  const floor=new T.Mesh(batch.geometry(),mat);floor.receiveShadow=true;root.add(floor);
  const grout=new T.Mesh(new T.PlaneGeometry(10,7*ROW_WORLD),new T.MeshLambertMaterial({color:0x526673}));
  grout.rotation.x=-Math.PI/2;grout.position.y=-.013;grout.receiveShadow=true;root.add(grout);
}

function buildSet(scene, low,texture,steelTexture,rockTexture){
  const root=new T.Group();scene.add(root);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=2;
  deck(root,texture);
  const batch=new Map(), v=new T.Object3D();
  const cube=new T.BoxGeometry();
  const rock=new T.IcosahedronGeometry(1,0);
  const rockDetail=new T.IcosahedronGeometry(1,1);
  const tube=new T.CylinderGeometry(.5,.5,1,8);
  const ice=new T.MeshLambertMaterial({color:0xc9dde7,map:rockTexture});
  const crust=new T.MeshLambertMaterial({color:0x85949c,map:rockTexture});
  const steel=new T.MeshLambertMaterial({color:0x858f9e,map:steelTexture});
  const steelLight=new T.MeshLambertMaterial({color:0xa7bcc7,map:steelTexture});
  const rust=new T.MeshLambertMaterial({color:0x935c43});
  const footing=new T.MeshLambertMaterial({color:0x465563,map:steelTexture});
  const red=new T.MeshBasicMaterial({color:0xff6c42});
  const amber=new T.MeshBasicMaterial({color:0xffbd5a});
  const mount=(g,m,x,y,z,a,b,c,rx=0,ry=0,rz=0,shadow=true)=>{
    const id=g.id+":"+m.id+":"+shadow;
    if(!batch.has(id))batch.set(id,{g,m,shadow,matrices:[]});
    v.position.set(x,y,z);v.scale.set(a,b,c);v.rotation.set(rx,ry,rz);v.updateMatrix();
    batch.get(id).matrices.push(v.matrix.clone());
  };
  const box=(m,x,y,z,a,b,c,rx=0,ry=0,rz=0,shadow=true)=>mount(cube,m,x,y,z,a,b,c,rx,ry,rz,shadow);
  const random=(()=>{let n=0x981da7;return()=>{n=Math.imul(n,1664525)+1013904223|0;return (n>>>0)/4294967296;};})();
  box(footing,0,-.54,0,10.9,1.02,9.43);
  box(steel,0,-.84,0,11.2,.19,9.7);
  box(footing,0,-1.44,0,10.5,.95,9.08);
  // Entire legal area stays level. Vertical props start beyond the ten lanes.
  for(const sign of [-1,1]){
    box(steelLight,sign*5.12,.04,0,.20,.12,8.87);
    box(steel,sign*5.28,.14,0,.15,.16,9.12);
    box(footing,sign*5.49,.39,-.09,.34,.77,8.84);
    box(steelLight,sign*5.48,.80,-.12,.38,.13,8.88);
    for(let i=0;i<6;i++){
      const z=-4.4+i*1.66;
      box(footing,sign*5.76,1.09,z,.74,2.18,.65);
      box(steelLight,sign*5.65,1.75,z,.49,.16,.75);
      box(red,sign*5.23,1.12,z,.045,.21,.37,0,0,0,false);
      box(rust,sign*5.18,.065,z,.16,.039,.29,0,.0,.0,false);
      box(ice,sign*(5.64+random()*.65),.13,z+.42,.41+random()*.63,.17,.48,.08,.2,0,false);
      if(i%2===0)box(steel,sign*5.22,1.19,z+.81,.12,.14,1.55);
    }
    // Broken lower rock under the deck lights; don’t repeat the opposite
    // bank’s silhouette. These triangles cast actual directional shadows.
    for(let i=0;i<(low?25:39);i++){
      const z=-8+random()*17, x=sign*(5.38+random()*2.5);
      const mat=i%4===0?ice:crust;
      mount(i%9===0?rockDetail:rock,mat,x,-.98+random()*1.05,z,.52+random()*1.4,.38+random()*1.0,.58+random()*1.32,random(),random()*6,random(),false);
    }
  }
  // Solid forward lip and lower cross-members. Bars never extend onto row 6.
  for(const z of [-4.66,4.66]){
    box(footing,0,.03,z,10.65,.20,.35);
    box(steelLight,0,.14,z,10.7,.12,.15);
    for(let c=0;c<20;c++)box(c%3===0?amber:steel,c*.5-4.76,.215,z,.18,.06,.08,0,0,0,false);
  }
  for(let c=0;c<9;c++){
    const x=c*1.2-4.8;
    box(steelLight,x,-1.16,4.72,.15,.58,.18,0,0,-.43);
    box(steelLight,x,-1.44,4.70,.19,.10,.13);
  }
  // Far-side relay. A second structure at left breaks the horizon and
  // the right-hand radar has a curved reflector and struts, not a picture.
  box(footing,-3.9,.35,-5.6,2.1,.7,2.0);
  box(steel,-4.6,1.02,-6.0,1.62,2.2,1.33,0,.15);
  box(steelLight,-4.59,2.18,-6.0,1.85,.22,1.58,0,.15);
  box(steel,-4.57,2.53,-5.98,.27,.70,.28);
  box(red,-4.4,2.88,-5.94,.22,.24,.24,0,0,0,false);
  for(let i=0;i<5;i++){
    box(steelLight,-4.54,.34+i*.33,-5.30,1.42,.075,.09);
    box(red,-4.38,.42+i*.32,-5.26,.73,.057,.08,0,0,0,false);
  }
  mount(tube,steel,4.2,.69,-5.8,.78,1.36,.88);
  mount(tube,footing,4.2,.24,-5.8,2.28,.48,1.96);
  const dish=new T.Group();
  const geom=new T.LatheGeometry([new T.Vector2(0,-.40),new T.Vector2(.35,-.37),new T.Vector2(.8,-.23),new T.Vector2(1.22,.02),new T.Vector2(1.35,.16)],20);
  const dishMat=new T.MeshLambertMaterial({color:0x78838e,map:steelTexture,side:T.DoubleSide});
  const reflector=new T.Mesh(geom,dishMat);reflector.castShadow=!low;reflector.receiveShadow=true;dish.add(reflector);
  const rim=new T.Mesh(new T.TorusGeometry(1.35,.053,5,24),steelLight);
  rim.rotation.x=Math.PI/2;rim.position.y=.16;dish.add(rim);
  const horn=new T.Mesh(new T.CylinderGeometry(.065,.11,.89,8),steelLight);horn.position.y=.2;dish.add(horn);
  const marker=new T.Mesh(new T.SphereGeometry(.095,8,6),red);marker.position.y=.65;dish.add(marker);
  dish.position.set(4.14,1.46,-5.77);dish.rotation.x=1.26;dish.rotation.z=-.42;dish.scale.setScalar(.87);root.add(dish);
  for(let i=0;i<11;i++){
    const x=i*1.95-9.7;
    mount(rock,crust,x,-1.1,-7.5-random()*2.4,1.73+random()*1.8,.65+random()*1.55,.9+random()*2.5,0,random()*6,0,false);
  }
  for(const {g,m,shadow,matrices} of batch.values()){
    const mesh=new T.InstancedMesh(g,m,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.receiveShadow=true;
    mesh.castShadow=shadow;
    root.add(mesh);
  }
  // Faded base and bridge-cable ribs offset outside all legal tiles.
  const points=[new T.Vector3(-5.4,1.1,-4.85),new T.Vector3(-2.9,.76,-5.04),new T.Vector3(-1,.63,-5.36),new T.Vector3(1.8,.60,-5.32),new T.Vector3(5.45,1.1,-4.85)];
  for(const offset of [0,.1]){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p.x,p.y+offset,p.z)));
    root.add(new T.Mesh(new T.TubeGeometry(curve,22,.039,5,false),footing));
  }
  return texture;
}
function rig(scene,low){
  const bounds=new T.Box3(new T.Vector3(-6.5,-1.3,-8.2),new T.Vector3(6.5,4.9,5.0));
  const sun=new T.DirectionalLight(0xd4e4f4,2.50);
  sun.position.copy(sunDir(318,48)).multiplyScalar(26);
  sun.castShadow=true;sun.shadow.mapSize.set(low?512:768,low?512:768);sun.shadow.normalBias=.023;sun.shadow.bias=-.0002;
  scene.add(sun,sun.target);fitShadowCamera(sun,bounds);
  const fill=new T.DirectionalLight(0x9bb4c9,.45);
  fill.position.copy(sunDir(140,30)).multiplyScalar(20);scene.add(fill,fill.target);
  scene.add(new T.HemisphereLight(0xaab9ce,0x646477,.87));
  const spill=new T.PointLight(0xff4830,11,5.7,2);spill.position.set(4.65,1.67,-3.7);scene.add(spill);
  if(!low){const lamp=new T.PointLight(0xff7137,7,4.2,2);lamp.position.set(-5.3,.88,3.9);scene.add(lamp);}
  return sun;
}
class Card {
  constructor(scene,geom,shadowGeom,map){
    const material=new T.MeshBasicMaterial({transparent:true,alphaTest:.045,depthWrite:true,fog:false,toneMapped:false,side:T.DoubleSide,forceSinglePass:true});
    this.body=new T.Mesh(geom,material);
    this.body.renderOrder=10;
    this.shadow=new T.Mesh(shadowGeom,new T.MeshBasicMaterial({
      map, transparent:true, depthWrite:false,toneMapped:false,blending:T.CustomBlending,
      blendSrc:T.DstColorFactor,blendDst:T.ZeroFactor,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6,
    }));
    this.shadow.renderOrder=5;
    scene.add(this.body,this.shadow);
  }
  hide(){this.body.visible=false;this.shadow.visible=false;}
}
export async function mountCourierSpatial(canvas,field,{low=false,lost,signal}={}){
  const loaded=await Promise.allSettled(MATERIALS.map(url=>new T.TextureLoader().loadAsync(url)));
  const maps=loaded.filter(x=>x.status==="fulfilled").map(x=>x.value);
  if(maps.length!==MATERIALS.length||signal?.aborted){for(const t of maps)t.dispose();throw new Error("Courier closed");}
  let renderer;
  try {renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,stencil:false,powerPreference:"low-power"});}
  catch(error){for(const t of maps)t.dispose();throw error;}
  for(const t of maps){t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;}

  renderer.setPixelRatio(Math.min(low?.8:1.15,window.devicePixelRatio||1));
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene();
  scene.background=new T.Color(0x0d1324);
  scene.fog=new T.Fog(0x263142,39,57);
  const camera=makeCourierCamera(),{view}=camera;
  const backdrop=new T.Mesh(new T.PlaneGeometry(46,30),new T.ShaderMaterial({
    side:T.DoubleSide,depthWrite:false,
    vertexShader:"varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader:`varying vec2 p; void main(){
      vec2 d=(p-vec2(.522,.651))*vec2(1.,1.27);float r=length(d);
      vec3 col=mix(vec3(.065,.105,.17),vec3(.018,.026,.054),p.y);
      float haze=sin(p.x*38.0+sin(p.y*75.0)*2.0)*.5+.5;
      col+=vec3(.17,.05,.08)*exp(-36.*r*r)*(.55+.42*haze);
      float body=1.-smoothstep(.014,.015,r);
      float crater=sin(d.x*710.0+d.y*410.0)*sin(d.y*830.0-d.x*90.0)+.38*sin(d.x*910.0-d.y*350.0);
      vec3 surface=vec3(.34,.095,.07)*(1.0+.16*crater)*(1.0-27.0*abs(d.y));
      col=mix(col,surface,body);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
  }));
  backdrop.position.copy(view.position).addScaledVector(view.getWorldDirection(new T.Vector3()),78);
  backdrop.quaternion.copy(view.quaternion);backdrop.renderOrder=-20;scene.add(backdrop);
  buildSet(scene,low,...maps);
  const sun=rig(scene,low);
  // Keep the rendered level in a color target, as in Cinderbanner's
  // forward pass. An accepted stride updates cards, not 70 tiles, the
  // industrial set, fog and the shadow map again.
  const worldColor=new T.WebGLRenderTarget(1,1,{depthBuffer:true,stencilBuffer:false,
    type:renderer.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType});
  const plate=new T.Scene();
  const plateView=new T.OrthographicCamera(-1,1,1,-1,.1,3);
  plateView.position.z=1;
  const plateGeom=new T.PlaneGeometry(2,2);
  const plateMat=new T.MeshBasicMaterial({map:worldColor.texture,depthTest:false,depthWrite:false});
  plate.add(new T.Mesh(plateGeom,plateMat));
  const actorsScene=new T.Scene();
  // Small light footprint in world space rather than a fullscreen glow.
  // Alpha-material falloff stays at the actual recipient's feet and moves
  // with the same camera as the terrain. No realtime relight of the diorama.
  const contactTextureCanvas=document.createElement("canvas");contactTextureCanvas.width=contactTextureCanvas.height=64;
  const ctx=contactTextureCanvas.getContext("2d");
  const aura=ctx.createRadialGradient(32,32,1,32,32,32);
  aura.addColorStop(0,"rgba(255,255,255,.92)");aura.addColorStop(.32,"rgba(255,255,255,.48)");aura.addColorStop(1,"rgba(255,255,255,0)");
  ctx.fillStyle=aura;ctx.fillRect(0,0,64,64);
  const contactTexture=new T.CanvasTexture(contactTextureCanvas);
  const contactMaterial=new T.MeshBasicMaterial({transparent:true,map:contactTexture,
    blending:T.AdditiveBlending,depthWrite:false,opacity:.58,toneMapped:false});
  const contactPlane=new T.PlaneGeometry(2.5,2.1);contactPlane.rotateX(-Math.PI/2);
  const contactLight=new T.Mesh(contactPlane,contactMaterial);
  contactLight.renderOrder=3;contactLight.visible=false;actorsScene.add(contactLight);
  const geom=new T.PlaneGeometry(1,1);geom.translate(0,.5,0); // Cinderbanner foot-origin card
  const shadowGeom=new T.PlaneGeometry(2,2);shadowGeom.rotateX(-Math.PI/2);
  const shadowTex=getShadowTex();
  const cards=new Map(), textures=new Map();
  let disposed=false, changedSize=true, oldW=0,oldH=0,lastDraw="",geometryCalls=0,geometryTriangles=0;
  function textureFor(source) {
    const can=source instanceof HTMLCanvasElement;
    const key=can?source:source.currentSrc;
    if(!key||(!can&&(!source.complete||!source.naturalWidth)))return null;
    const frame=can?source.dataset.unitFrame:"";
    const existing=textures.get(key);
    if(existing&&existing.frame===frame)return existing.t;
    if(!existing&&textures.size>=20)return null;
    const c=existing?.c||document.createElement("canvas"),w=can?source.width:source.naturalWidth,h=can?source.height:source.naturalHeight;
    const k=Math.min(1,256/w,512/h);
    c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
    c.getContext("2d").drawImage(source,0,0,c.width,c.height);
    const t=existing?.t||new T.CanvasTexture(c);
    t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.needsUpdate=true;
    textures.set(key,{t,c,frame});return t;
  }
  const onLost=(e)=>{e.preventDefault();lost?.();};
  canvas.addEventListener("webglcontextlost",onLost,{once:true});
  function render(actors,busy,contact){
    if(disposed)return [];
    const w=field.clientWidth,h=field.clientHeight;
    if(!w||!h)return [];
    if(w!==oldW||h!==oldH){renderer.setSize(w,h,false);oldW=w;oldH=h;changedSize=true;}
    const visible=[], poses=[];let paths=0;
    for(const card of cards.values())card.hide();
    for(const u of actors){
      if(u.defeated)continue;
      const root=[...field.querySelectorAll(".t-token[data-visual-unit]")].find(n=>n.dataset.visualUnit===u.id);
      if(!root||root.matches(".travel-ghost,.hit-reacting,.attacking"))continue;
      const traversing=root.hasAttribute("data-motion-path");
      if(!traversing&&root.matches(".is-moving"))continue;
      const source=root.querySelector("canvas.t-skinned-actor") ?? root.querySelector("img.body");
      if(!source)continue;
      const tex=textureFor(source);
      if(!tex)continue;
      const width=source.offsetWidth,height=source.offsetHeight;
      if(!width||!height)continue;
      let card=cards.get(u.id);
      if(!card){card=new Card(actorsScene,geom,shadowGeom,shadowTex);cards.set(u.id,card);}
      const wWorld=Math.min(1.95,width*camera.sx/w*1.13);
      const hWorld=Math.min(3.85,height*camera.sy/h*1.13);
      const mirror=getComputedStyle(source).scale.startsWith("-1");
      let [x,y,z]=point(u.c,u.r);
      if(traversing){
        const translate=getComputedStyle(root).translate;
        const m=translate==="none"?[0,0]:translate.split(" ").map(n=>parseFloat(n));
        if(!m.every(Number.isFinite))continue;
        const dx=m[0]*camera.sx/w,dz=(m[1]??0)*camera.sy/h/Math.sin(PITCH);
        x+=dx*Math.cos(YAW)+dz*Math.sin(YAW);
        z+=-dx*Math.sin(YAW)+dz*Math.cos(YAW);
      }
      card.body.quaternion.copy(view.quaternion);card.body.position.set(x,y+.016,z);
      card.body.rotation.z+=traversing?(mirror?.035:-.035):0;
      card.body.scale.set(wWorld*(mirror?-1:1),hWorld,1);
      // Canvas and img share their existing art; no new sprite fetch is made.
      if(card.body.material.map!==tex){card.body.material.map=tex;card.body.material.needsUpdate=true;}
      card.body.material.side=T.DoubleSide;
      card.body.visible=true;
      card.shadow.position.set(x,.028,z);
      const rad=clamp(wWorld*.34,.27,.62);
      card.shadow.scale.set(rad,1,rad*.66);
      card.shadow.visible=true;
      visible.push(u.id);if(traversing)paths++;
      poses.push([u.id,tex.id,source.dataset.unitFrame??"",x.toFixed(3),z.toFixed(3),wWorld.toFixed(3),hWorld.toFixed(3),mirror]);
    }
    if(contact){
      const mark=actors.find(u=>u.id===contact.targetId);
      contactLight.visible=!!mark;
      if(mark){
        const [x,,z]=point(mark.c,mark.r);contactLight.position.set(x,.019,z);
        contactMaterial.color.setHex(contact.kind==="rend"?0xe96f2b:0x37a4e6);
      }
    } else contactLight.visible=false;
    canvas.dataset.contact=contactLight.visible?"true":"false";
    const signature=JSON.stringify([w,h,poses,contact?.targetId??null,contact?.kind??null]);
    if(!changedSize&&signature===lastDraw)return visible;
    lastDraw=signature;
    if(changedSize){
      const size=renderer.getDrawingBufferSize(new T.Vector2());
      worldColor.setSize(size.x,size.y);
      sun.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;
      renderer.setRenderTarget(worldColor);
      renderer.render(scene,view);
      geometryCalls=renderer.info.render.calls;
      geometryTriangles=renderer.info.render.triangles;
      renderer.setRenderTarget(null);
      changedSize=false;
    }
    renderer.render(plate,plateView);
    renderer.autoClear=false;
    renderer.clearDepth();
    renderer.render(actorsScene,view);
    renderer.autoClear=true;
    const gl=renderer.getContext();
    if(gl.isContextLost())throw new Error("Courier context lost");
    canvas.dataset.paths=String(paths);
    canvas.dataset.drawCalls=String(renderer.info.render.calls+1);
    canvas.dataset.geometryCalls=String(geometryCalls);
    canvas.dataset.geometryTriangles=String(geometryTriangles);
    canvas.dataset.triangles=String(renderer.info.render.triangles);
    canvas.dataset.textures=String(renderer.info.memory.textures);
    canvas.dataset.quality=low?"mobile":"standard";
    return visible;
  }
  function projection(c,r){
    const v=new T.Vector3(...point(c,r)).project(view);
    return [(v.x+1)*50,(1-v.y)*50];
  }
  return {render,projection,dispose(){
    if(disposed)return;disposed=true;
    canvas.removeEventListener("webglcontextlost",onLost);
    const free=new Set();
    for(const owned of [scene,plate,actorsScene])owned.traverse(o=>{
      if(o.geometry)free.add(o.geometry);
      if(o.material)free.add(o.material);
      if(o.shadow?.map)free.add(o.shadow.map);
    });
    free.add(worldColor);free.add(contactTexture);
    for(const t of maps)free.add(t);
    for(const {t} of textures.values())free.add(t);
    for(const o of free)o.dispose?.();
    releaseShadowTexture();
    renderer.dispose();renderer.forceContextLoss();
  }};
}
