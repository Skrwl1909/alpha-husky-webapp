/** Howl-only pressure render pass. All coordinates are existing tactical field
 * projections. No simulation, post-process pipeline, or renderer dependency. */
export type PressurePoint = {x:number;y:number};
export type PressureFrame = {
  origin:PressurePoint;
  step:PressurePoint;
  lo:PressurePoint;
  hi:PressurePoint;
  radius:number;
};

const vertex=`
attribute vec2 point;
attribute vec4 pigment;
uniform vec2 size;
varying vec4 paint;
void main(){
 paint=pigment;
 gl_Position=vec4(point.x/size.x*2.-1.,1.-point.y/size.y*2.,0.,1.);
}
`;
const fragment=`
precision mediump float;
varying vec4 paint;
uniform vec2 resolution;
uniform vec4 boardClip;
void main(){
 vec2 p=vec2(gl_FragCoord.x,resolution.y-gl_FragCoord.y);
 vec2 a=min(p-boardClip.xy,boardClip.zw-p);
 gl_FragColor=paint*smoothstep(-1.,5.,min(a.x,a.y));
}
`;

const slices=44,tau=Math.PI*2;
const rays=Array.from({length:slices+1},(_,i)=>{
  const theta=i*tau/slices;
  return {cos:Math.cos(theta),sin:Math.sin(theta),theta,
    wav:Math.sin(theta*7+.9)*.54+Math.sin(theta*11+1.2)*.2+Math.sin(theta*3)*.26};
});
const particles=Array.from({length:29},(_,i)=>{
  const f=(i*.754877666+.158)%1,a=tau*f;
  return {x:Math.cos(a),y:Math.sin(a),seed:(i*.618033989+.22)%1};
});
const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const ease=(a:number,b:number,t:number)=>{const k=clamp((t-a)/(b-a));return k*k*(3-2*k);};
type RGB=readonly [number,number,number];
const tar=[.11,.043,.025] as const, brass=[.87,.37,.132] as const, ash=[.8,.44,.205] as const;
const cream=[1,.84,.57] as const, white=[1,.94,.78] as const, coal=[.26,.119,.068] as const;
type Ink = {reset:()=>void;ellipse:(shape:{r:number;w:number;dy:number;dyWave:number;phase:number;alpha:number;
  color:RGB;noise:number;twist?:number;near?:number;broken?:number;from?:number;to?:number;})=>void;
  ember:(x:number,y:number,vx:number,vy:number,width:number,color:RGB,a:number)=>void;upload:()=>number};

/** A compact mesh, not a sprite: projected ribbons are cut into independently
 * colored sections. The parameters are in board-space cells; the top ribbon
 * silhouettes above its floor reflection. All layers share one draw. */
function ink(d:Device, cx:number, cy:number, sx:number, sy:number):Ink{
  const v=d.vertices;
  let count=0;
  const point=(x:number,y:number,c:RGB,a:number)=>{
    if(count+6>v.length)return;
    v[count++]=x;v[count++]=y;
    v[count++]=c[0]*a;v[count++]=c[1]*a;v[count++]=c[2]*a;v[count++]=a;
  };
  function ellipse(o:Parameters<Ink["ellipse"]>[0]){
    if(o.alpha<.004||o.r<.045)return;
    const limit=o.to??slices;
    const evalRay=(i:number)=>{
      const p=rays[i], wave=.52*p.wav+.48*Math.sin(p.theta*5+o.phase);
      const radius=o.r+wave*o.noise;
      const z=o.dy+o.dyWave*(.42+.58*p.wav);
      const a=o.alpha*(.70+.30*wave)*(.76+(o.near??0)*p.sin);
      const tear=o.broken??0;
      const atten=tear?1-tear*ease(.0,.78,.5+.5*Math.sin(p.theta*4+o.phase+.72*Math.sin(p.theta*9))):1;
      const w=o.w*(.79+.34*(wave+1));
      const x=p.cos,y=p.sin;
      const ox=cx+(o.twist??0)*p.sin*sx;
      return {x0:ox+x*(radius-w)*sx,y0:cy+(y*(radius-w)-z)*sy,
        x1:ox+x*radius*sx,y1:cy+(y*radius-z)*sy,
        x2:ox+x*(radius+w)*sx,y2:cy+(y*(radius+w)-z)*sy,a:clamp(a*atten)};
    };
    let a=evalRay(o.from??0);
    for(let i=(o.from??0)+1;i<=limit;i++){
      const b=evalRay(i),c=o.color;
      point(a.x0,a.y0,c,0);point(a.x1,a.y1,c,a.a);point(b.x1,b.y1,c,b.a);
      point(a.x0,a.y0,c,0);point(b.x1,b.y1,c,b.a);point(b.x0,b.y0,c,0);
      point(a.x1,a.y1,c,a.a);point(a.x2,a.y2,c,0);point(b.x2,b.y2,c,0);
      point(a.x1,a.y1,c,a.a);point(b.x2,b.y2,c,0);point(b.x1,b.y1,c,b.a);
      a=b;
    }
  }
  function ember(x:number,y:number,vx:number,vy:number,width:number,c:RGB,a:number){
    const xx=cx+x*sx,yy=cy+y*sy,tailX=xx-vx*sx,tailY=yy-vy*sy;
    const span=Math.hypot(vx,vy)||1,px=width*vy/span*sx,py=width*-vx/span*sy;
    point(tailX,tailY,c,0);point(xx+px,yy+py,c,a);point(xx-px,yy-py,c,a);
    point(xx+px,yy+py,c,a);point(xx-px,yy-py,c,a);point(xx+vx*.1*sx,yy+vy*.1*sy,c,0);
  }
  return {reset(){count=0;},ellipse,ember,upload(){
    d.gl.bufferSubData(d.gl.ARRAY_BUFFER,0,v.subarray(0,count));
    return count/6;
  }};
}
function ink2d(c:CanvasRenderingContext2D,cx:number,cy:number,sx:number,sy:number,rect:readonly number[]):Ink {
  const rgba=(rgb:RGB,a:number)=>`rgba(${rgb.map(v=>Math.round(v*255)).join(",")},${clamp(a)})`;
  function ellipse(o:Parameters<Ink["ellipse"]>[0]){
    if(o.alpha<.006||o.r<.045)return;
    c.save();c.translate(cx,cy);c.scale(sx,sy);
    for(const [band,colAlpha] of [[1.66,.19],[1.01,.34],[.46,.56]]){
      c.beginPath();
      let joined=false;
      for(let i=o.from??0;i<=(o.to??slices);i++){
        const p=rays[i],wave=.52*p.wav+.48*Math.sin(p.theta*5+o.phase);
        const a=.5+.5*Math.sin(p.theta*4+o.phase+.72*Math.sin(p.theta*9));
        if((o.broken??0)*ease(.23,.79,a)>.57){joined=false;continue;}
        const r=o.r+wave*o.noise,x=p.cos*r+(o.twist??0)*p.sin;
        const y=p.sin*r-o.dy-o.dyWave*(.42+.58*p.wav);
        if(joined)c.lineTo(x,y);else c.moveTo(x,y);
        joined=true;
      }
      c.lineWidth=o.w*band;c.lineCap="round";c.lineJoin="round";
      c.strokeStyle=rgba(o.color,o.alpha*colAlpha);
      c.stroke();
    }
    c.restore();
  }
  function ember(x:number,y:number,vx:number,vy:number,width:number,rgb:RGB,a:number){
    const headX=cx+x*sx,headY=cy+y*sy,dx=vx*sx,dy=vy*sy;
    const length=Math.hypot(dx,dy)||1,k=width*sx/length;
    c.beginPath();c.moveTo(headX-dx,headY-dy);
    c.lineTo(headX+dy*k,headY-dx*k);c.lineTo(headX-dy*k,headY+dx*k);
    c.closePath();c.fillStyle=rgba(rgb,a);c.fill();
  }
  return {reset(){
    c.clearRect(0,0,rect[4],rect[5]);
    c.save();c.beginPath();c.rect(rect[0],rect[1],rect[2],rect[3]);c.clip();
  },ellipse,ember,upload(){c.restore();return 0;}};
}
function stage(t:number,extent:number,g:Ink){
  const intake=ease(0,.105,t)*(1-ease(.14,.23,t));
  const p=clamp((t-.128)/.54);
  const r=.20+(extent+.17)*(1-Math.pow(1-p,1.2));
  const energy=ease(.12,.23,t)*(1-ease(.44,.78,t));
  const coalLife=ease(.28,.53,t)*(1-ease(.67,.99,t));
  const loft=t*7.3;
  const plume=ease(.106,.215,t)*(1-ease(.24,.45,t));
  const ripple=(r:number,w:number,dy:number,dyWave:number,phase:number,alpha:number,color:RGB,noise:number,
    near=0,broken=0,twist=0)=>g.ellipse({r,w,dy,dyWave,phase,alpha,color,noise,near,broken,twist});
  // Dark floor first, then its warm reflection. Detached sparks remain after the crest.
  ripple(Math.min(extent*.73,r*.72),.70,0,0,1.5,coalLife*.53,tar,.19,0,.30);
  ripple(Math.min(extent*.72,r*.68),.21,0,.02,loft*.27,coalLife*.36,coal,.15,0,.66);
  ripple(Math.max(.12,r-.12),.44,0,0,loft*.4,energy*.65,brass,.07,.15,.18);
  ripple(Math.max(.10,r-.16),.25,.19,.11,loft,energy*.45,ash,.13,.13,.63,.03);
  ripple(.17+p*.88,.12,.39+p*.53,.27,loft*1.7,plume*.70,cream,.16,.07,.91,.18);
  ripple(r,.17,.31,.27,loft*1.46,energy*.58,cream,.17,.47,.87,-.045);
  ripple(r,.061,.07,.055,loft*.9,energy*.88,white,.093,.13,.67);
  ripple(Math.max(.11,r-.32),.058,.10,.067,loft+2,energy*.56,cream,.123,.06,.89);
  ripple(.29-t*.93,.105,.04,.016,2,intake*.87,cream,.049,0,.24);
  for(const k of particles){
    const time=clamp((t-.17-.08*k.seed)*1.57);
    const distance=.40+time*(extent+.20)*(.67+.45*k.seed);
    const rise=(.15+.39*k.seed)*Math.sin(time*Math.PI);
    const life=ease(.06,.19,time)*(1-ease(.66,.97,time));
    if(life<.015)continue;
    g.ember(k.x*distance,k.y*distance-rise,k.x*(.07+.13*k.seed),k.y*.13+.03,.021+k.seed*.017,
       k.seed>.62?cream:ash,life*(.41+.39*k.seed));
  }
}

type Device={canvas:HTMLCanvasElement;gl:WebGLRenderingContext;u:Record<string,WebGLUniformLocation>;vertices:Float32Array};
let device:Device|undefined;
let failed=false;
let owner:object|undefined;
let raster:HTMLCanvasElement|undefined;

export function howlMotionAllowed(){
  return typeof document !== "undefined" && !document.hidden
    && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    && !document.querySelector("html.ah-perf-lite,body.ah-perf-lite");
}

function setup():Device|undefined {
  if(device||failed||!howlMotionAllowed())return device;
  const canvas=document.createElement("canvas");
  canvas.className="t-howl-pressure";
  canvas.setAttribute("aria-hidden","true");
  try{
    const gl=canvas.getContext("webgl",{alpha:true,antialias:false,depth:false,stencil:false,
      premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:"low-power",failIfMajorPerformanceCaveat:true});
    if(!gl){failed=true;return;}
    // Avoid charging the first cast for known CPU rasterizers. This value is
    // used only as a local yes/no, never reported, stored, or sent.
    const debug=gl.getExtension("WEBGL_debug_renderer_info");
    if (debug && /swiftshader|llvmpipe|software rasterizer/i.test(String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)))) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      failed=true;return;
    }
    const p=gl.createProgram();
    if(!p)throw Error("program");
    for(const [stage,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
      const s=gl.createShader(stage);
      if(!s)throw Error("shader");
      gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error("compile");
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error("link");
    const b=gl.createBuffer();
    if(!b)throw Error("buffer");
    gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,b);
    const vertices=new Float32Array((slices*12*8+particles.length*6)*6);
    gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
    for(const [name,len,offset] of [["point",2,0],["pigment",4,8]] as const){
      const index=gl.getAttribLocation(p,name);
      if(index<0)throw Error("attribute");
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index,len,gl.FLOAT,false,24,offset);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const u:Device["u"]={};
    for(const key of ["resolution","size","boardClip"]) {
      const location=gl.getUniformLocation(p,key);if(!location)throw Error("uniform");u[key]=location;
    }
    // Keep UI functional if the webview loses its GPU context. No automatic
    // recompile in a later cast on a weakened/lost context.
    canvas.addEventListener("webglcontextlost",()=>{failed=true;});
    device={canvas,gl,u,vertices};
    return device;
  }catch{failed=true;return;}
}

/** Compile once in standby on Standard; no idle draw loop or active surface. */
export function warmHowlPressure(){
  if(!howlMotionAllowed()||device||failed)return;
  if(typeof window.requestIdleCallback==="function"){
    const id=window.requestIdleCallback(()=>{setup();});
    return ()=>window.cancelIdleCallback(id);
  }
  // On a webview without idle scheduling, do not compile on stage entry.
}

export function drawHowlPressure(board:HTMLElement, frame:PressureFrame, ms:number, onReady:(active:boolean)=>void){
  if(!howlMotionAllowed()||owner)return;
  let d=setup();
  if(failed||d?.gl.isContextLost())d=undefined;
  const rect=board.getBoundingClientRect();
  const sx=rect.width/100,sy=rect.height/100;
  const stepX=frame.step.x*sx, stepY=frame.step.y*sy;
  if(!(stepX>2&&stepY>2&&ms>100))return;
  // Physically credible vertical projection independent of the tall mobile
  // grid layout. The separate confirmed footprint still covers actual cells.
  const liftScale=Math.max(1.1,1.40*stepY/stepX);
  const loY=Math.max(frame.lo.y*sy,(frame.origin.y*sy-(frame.radius+.85)*stepY/liftScale));
  const hiY=Math.min(frame.hi.y*sy,(frame.origin.y*sy+(frame.radius+.65)*stepY/liftScale));
  const x0=Math.max(0,Math.floor(frame.lo.x*sx-stepX*.19));
  const y0=Math.max(0,Math.floor(loY-stepY*.21));
  const w=Math.min(rect.width,Math.ceil(frame.hi.x*sx+stepX*.19))-x0;
  const h=Math.min(rect.height,Math.ceil(hiY+stepY*.10))-y0;
  if(w<1||h<1)return;
  // Bound fill cost at desktop and high DPR. Soft energy does not need a full-DPR pass.
  const scale=Math.min(.92,Math.sqrt(24000/(w*h)),210/Math.max(w,h));
  const stamp={};
  let canvas:HTMLCanvasElement|undefined,g:Ink|undefined;
  let raf=0;
  const start=performance.now();
  function attach(gpu:Device|undefined){
    if(gpu)canvas=gpu.canvas;
    else {
      raster??=document.createElement("canvas");
      raster.className="t-howl-pressure";
      raster.setAttribute("aria-hidden","true");
      canvas=raster;
    }
    canvas.dataset.howlRenderer=gpu?"mesh":"canvas";
    canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
    Object.assign(canvas.style,{left:x0+"px",top:y0+"px",width:w+"px",height:h+"px"});
    const a=canvas.width/w,b=canvas.height/h;
    const x=(frame.lo.x*sx-x0),y=(frame.lo.y*sy-y0);
    const x1=frame.hi.x*sx-x0,y1=frame.hi.y*sy-y0;
    if(gpu){
      const {gl,u}=gpu;
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(u.resolution,canvas.width,canvas.height);
      gl.uniform2f(u.size,w,h);
      gl.uniform4f(u.boardClip,x*a,y*b,x1*a,y1*b);
      g=ink(gpu,frame.origin.x*sx-x0,frame.origin.y*sy-y0,stepX,stepY/liftScale);
    }else{
      const c=canvas.getContext("2d");
      if(!c)return false;
      c.setTransform(a,0,0,b,0,0);
      g=ink2d(c,frame.origin.x*sx-x0,frame.origin.y*sy-y0,stepX,stepY/liftScale,[x,y,x1-x,y1-y,w,h]);
    }
    board.appendChild(canvas);
    return true;
  }
  if(!attach(d))return;
  owner=stamp;
  const cleanup=()=>{
    cancelAnimationFrame(raf);
    if(owner!==stamp)return;
    owner=undefined;canvas?.remove();
  };
  let last=start,slow=0;
  const paint=(t:number)=>{
    if(owner!==stamp||!g)return;
    if(!board.isConnected||!howlMotionAllowed()||
      Math.abs(board.clientWidth-rect.width)>2||Math.abs(board.clientHeight-rect.height)>2){
      cleanup();onReady(false);return;
    }
    if(t-start>=ms){cleanup();return;}
    if(d){
      slow=t-last>55?slow+1:Math.max(0,slow-1);
      if(failed||d.gl.isContextLost()||slow>=2){
        // Do not sustain a device-bound GPU stall. Continue the same phase
        // in the lightweight procedural painter, with no duplicate cue.
        failed=true;d=undefined;canvas?.remove();
        if(!attach(d)){cleanup();onReady(false);return;}
      }
    }
    last=t;
    g.reset();stage(clamp((t-start)/ms),frame.radius,g);
    const count=g.upload();
    if(d){d.gl.clear(d.gl.COLOR_BUFFER_BIT);if(count)d.gl.drawArrays(d.gl.TRIANGLES,0,count);}
    raf=requestAnimationFrame(paint);
  };
  onReady(true);paint(start);
  return cleanup;
}
