import {useEffect,useId,useState} from 'react';

const backdrop='/images/tactical_ops/signal_atlas/v3/runtime/backgrounds/atlas_relay_chamber_v3';
const fullBackdrop=backdrop+'.webp';
const compactBackdrop=backdrop+'_471.webp';

type ChamberNode = {
 id:string; x:number; y:number; family:string; requires:string[];
 state:'owned'|'available'|'locked'; selected:boolean; acquired:boolean;
};
type Props = {width:number;height:number;scale:number;compact:boolean;heroId:string;nodes:ChamberNode[]};

/** Pure presentation: world-space architecture, conduits and sockets.
 * The existing DOM nodes, SVG status edges and server-owned progression remain authoritative. */
export function LivingNeuralChamber({width:w,height:h,scale,compact,heroId,nodes}:Props){
 const prefix='atlas-chamber-'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
 const id=(name:string)=>prefix+'-'+name;
 const paint=(name:string)=>'url(#'+id(name)+')';
 const cx=w/2;
 const identity=heroId==='alpha'?'alpha':heroId==='ally-02'?'cnc':'shadow';
 const accent={alpha:'#8be2de',cnc:'#9dccfd',shadow:'#d1adf4'}[identity];
 const metal={alpha:'#c28756',cnc:'#abc1cf',shadow:'#a184b4'}[identity];
 const lining={alpha:'#534031',cnc:'#334c62',shadow:'#3a2c55'}[identity];
 const bays=nodes.filter(n=>n.family==='active');
 const doctrines=nodes.filter(n=>n.family==='doctrine');
 const bayWidth=compact?100:154;
 const branchWidth=compact?164:340;
 const chamfer=(x:number,y:number,ww:number,hh:number,k:number)=>`M${x+k} ${y}H${x+ww-k}L${x+ww} ${y+k}V${y+hh-k}L${x+ww-k} ${y+hh}H${x+k}L${x} ${y+hh-k}V${y+k}Z`;
 const bayBottom=Math.max(...nodes.filter(n=>n.family==='active'||n.family==='upgrade').map(n=>n.y))+57;
 const byId=new Map(nodes.map(n=>[n.id,n]));
 const rows=[...new Set(nodes.map(n=>n.y))].sort((a,b)=>a-b);
 const joints=rows.slice(1).map((y,i)=>(rows[i]+y)/2+10);
 const edges=nodes.flatMap(n=>n.requires.flatMap(key=>{
  const p=byId.get(key);if(!p)return [];
  const mid=(p.y+n.y)/2;
  return [{key:n.id+':'+key,energized:p.state==='owned'&&n.state==='owned',acquired:p.state==='owned'&&n.state==='owned'&&n.acquired,d:'M '+p.x+' '+p.y+' C '+p.x+' '+mid+', '+n.x+' '+mid+', '+n.x+' '+n.y}];
 }));
 const conduitChannels=edges.map(e=>e.d).join(' ');
 const liveConduitChannels=edges.filter(e=>e.energized).map(e=>e.d).join(' ');
 const core=nodes.find(n=>n.family==='core');
 const artHeight=Math.min(h,710);
 // SVG uses aspect-cover. Pick the derivative only when neither axis needs upsampling.
 const [density,setDensity]=useState(()=>typeof window==='undefined'?1:(window.devicePixelRatio||1));
 const requiredDensity=density*scale;
 const needFull=requiredDensity*Math.max(w/471,artHeight/836)>1;
 const [imageSource,setImageSource]=useState(()=>needFull?fullBackdrop:compactBackdrop);
 useEffect(()=>{
  const query=window.matchMedia?.(`(resolution: ${density}dppx)`);
  const onDensity=()=>setDensity(window.devicePixelRatio||1);
  if(query?.addEventListener){
   query.addEventListener('change',onDensity);
   return ()=>query.removeEventListener('change',onDensity);
  }
  window.addEventListener('resize',onDensity);
  return ()=>window.removeEventListener('resize',onDensity);
 },[density]);
 useEffect(()=>{
  if(!needFull||imageSource===fullBackdrop)return;
  const image=new Image();
  let active=true;
  image.src=fullBackdrop;
  image.decode().then(()=>{if(active)setImageSource(fullBackdrop);},()=>{});
  return ()=>{active=false;};
 },[needFull,imageSource]);
 const confirmed=nodes.some(n=>n.acquired&&n.state==='owned');
 const shoulder=compact?156:300;
 const truss=(x:number,side:number)=>{
  const d=identity==='alpha'
   ? `M${x} 0L${x+side*73} 29L${x+side*128} 130L${x+side*100} 163L${x+side*47} 62Z`
   : identity==='cnc'
   ? `M${x} 0H${x+side*108}V40H${x+side*126}V154H${x+side*103}V63H${x+side*44}L${x} 30Z`
   : `M${x} 0Q${x+side*126} -2 ${x+side*133} 145Q${x+side*122} 119 ${x+side*92} 104Q${x+side*69} 30 ${x} 35Z`;
  return <g key={side}><path d={d} fill="#060c14" stroke="#04070c" strokeWidth="8" transform="translate(0 6)"/>
   <path d={d} fill={paint('frame')} stroke={metal} strokeOpacity=".84" strokeWidth="1.5"/>
   <path d={d} fill="none" stroke={accent} strokeOpacity=".24" strokeWidth="1" strokeDasharray={identity==='cnc'?'12 4':'2 7'}/></g>;
 };
 const backbone=(d:string,key:string)=><g key={key}>
  <path d={d} stroke="#03080f" strokeWidth="18"/>
  <path d={d} stroke={paint('frame')} strokeWidth="13"/>
  <path d={d} stroke={metal} opacity=".42" strokeWidth="8"/>
  <path d={d} stroke="#05101b" strokeWidth="6"/>
  <path d={d} stroke={accent} strokeWidth="1.25" strokeOpacity=".38"/>
 </g>;
 const coreHousing=identity==='alpha'
   ? 'M0 -73L31 -63 64 -39 72 5 59 46 31 64 0 72 -31 64 -59 46 -72 5 -64 -39 -31 -63Z'
   : identity==='cnc'
   ? chamfer(-71,-64,142,128,12)
   : 'M0 -74C51 -71 72 -34 66 3C75 40 42 66 0 73C-42 66 -75 40 -66 3C-72 -34 -51 -71 0 -74Z';
 return <div className="sav3-chamber" data-chamber-identity={identity} aria-hidden="true"><svg width={w} height={h} viewBox={'0 0 '+w+' '+h} focusable="false">
  <defs>
   <linearGradient id={id('frame')} x1="0" x2="1" y1="0" y2="1">
    <stop stopColor={metal}/><stop offset=".12" stopColor={lining}/>
    {identity==='alpha'?<>
     <stop offset=".16" stopColor="#583623"/><stop offset=".17" stopColor="#30251f"/><stop offset=".52" stopColor="#191919"/><stop offset=".77" stopColor="#523727"/><stop offset=".8" stopColor="#211d1b"/>
    </>:identity==='cnc'?<>
     <stop offset=".18" stopColor="#51717f"/><stop offset=".19" stopColor="#1d2d37"/><stop offset=".47" stopColor="#253b48"/><stop offset=".48" stopColor="#0c1924"/><stop offset=".72" stopColor="#2c4352"/><stop offset=".74" stopColor="#314b5b"/>
    </>:<>
     <stop offset=".28" stopColor="#39324a"/><stop offset=".51" stopColor="#171929"/><stop offset=".78" stopColor="#252238"/>
    </>}
    <stop offset="1" stopColor="#0b1621"/>
   </linearGradient>
   <radialGradient id={id('well')}>
    <stop stopColor={lining} stopOpacity=".12"/><stop offset=".52" stopColor="#08111a" stopOpacity=".34"/><stop offset="1" stopColor="#02070d" stopOpacity=".91"/>
   </radialGradient>
   <linearGradient id={id('wall')} x1="0" x2="1" y1="0" y2="0">
    <stop stopColor="#070e15"/><stop offset=".11" stopColor="#172732"/><stop offset=".32" stopColor="#101e28"/><stop offset=".5" stopColor="#172c35"/><stop offset=".68" stopColor="#101e28"/><stop offset=".89" stopColor="#172732"/><stop offset="1" stopColor="#070e15"/>
   </linearGradient>
   <linearGradient id={id('steel')} x1="0" y1="0" x2="1" y2="1">
    <stop stopColor="#53636a"/><stop offset=".2" stopColor="#182832"/><stop offset=".54" stopColor="#101920"/><stop offset=".78" stopColor="#293e46"/><stop offset="1" stopColor="#0a1218"/>
   </linearGradient>
   <linearGradient id={id('rail')} x1="0" x2="1" y1="0" y2="0">
    <stop stopColor="#0a1119"/><stop offset=".23" stopColor="#41535d"/><stop offset=".43" stopColor="#18252e"/><stop offset=".67" stopColor="#0a151d"/><stop offset=".9" stopColor="#31444e"/><stop offset="1" stopColor="#080f15"/>
   </linearGradient>
   <radialGradient id={id('socket')}>
    <stop offset=".63" stopColor="#080e14"/><stop offset=".81" stopColor="#15252d"/><stop offset=".89" stopColor="#43555c"/><stop offset=".95" stopColor="#111b23"/><stop offset="1" stopColor="#070d13"/>
   </radialGradient>
   <radialGradient id={id('coreGlow')}>
    <stop stopColor={accent} stopOpacity=".24"/><stop offset=".58" stopColor={accent} stopOpacity=".09"/><stop offset="1" stopColor={accent} stopOpacity="0"/>
   </radialGradient>
   <linearGradient id={id('fade')} x1="0" x2="0" y1="0" y2="1">
    <stop stopColor="white" stopOpacity=".77"/><stop offset=".55" stopColor="white" stopOpacity=".46"/><stop offset="1" stopColor="white" stopOpacity="0"/>
   </linearGradient>
   <mask id={id('artMask')} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={artHeight}>
    <rect width={w} height={artHeight} fill={paint('fade')}/>
   </mask>
   <linearGradient id={id('bayWall')} x1="0" y1="0" x2="1" y2="0">
    <stop stopColor="#060c12"/><stop offset=".1" stopColor="#1a2b34"/><stop offset=".16" stopColor="#0b151e"/><stop offset=".5" stopColor="#101e28"/><stop offset=".84" stopColor="#0b151e"/><stop offset=".92" stopColor="#243943"/><stop offset="1" stopColor="#070d14"/>
   </linearGradient>
   <linearGradient id={id('bayFloor')} x1="0" y1="0" x2="0" y2="1">
    <stop stopColor="#354853"/><stop offset=".15" stopColor="#152631"/><stop offset=".58" stopColor="#0d1720"/><stop offset="1" stopColor="#080f16"/>
   </linearGradient>
   <radialGradient id={id('reactorLight')}>
    <stop stopColor={accent} stopOpacity=".3"/><stop offset=".65" stopColor={accent} stopOpacity=".1"/><stop offset="1" stopColor={accent} stopOpacity="0"/>
   </radialGradient>
   <radialGradient id={id('socketLight')}>
    <stop offset=".46" stopColor={accent} stopOpacity="0"/>
    <stop offset=".7" stopColor={accent} stopOpacity=".13"/>
    <stop offset="1" stopColor={accent} stopOpacity="0"/>
   </radialGradient>
  </defs>
  <rect width={w} height={h} fill={paint('wall')}/>
  <image href={imageSource} onError={()=>{if(imageSource===compactBackdrop)setImageSource(fullBackdrop);}} width={w} height={artHeight} preserveAspectRatio="xMidYMid slice" mask={paint('artMask')}/>

  <rect width={w} height={artHeight} fill={paint('well')} opacity=".7"/>
  {/* Cutaway structure wraps the same play-space; it neither connects nor hides talent nodes. */}
  <g data-chamber-architecture={identity}>
   {[-1,1].map(side=>truss(cx+side*(shoulder-120),side))}
   {[-1,1].map(side=>{
    const x=cx+side*(shoulder-30);
    const route=identity==='alpha'
     ? `M${x} 7L${x+side*31} 93L${x+side*39} 168L${x+side*22} 274L${x+side*42} 401L${x+side*6} 517L${x+side*15} 685`
     : identity==='cnc'
     ? `M${x} 8V97H${x+side*34}V419H${x+side*12}V512H${x+side*28}V686`
     : `M${x} 8Q${x+side*53} 104 ${x+side*29} 225T${x+side*39} 417Q${x-side*15} 566 ${x+side*27} 686`;
    return <g key={side} fill="none">{backbone(route,'wall')}
      {[143,254,392,485,612].map((y,i)=><path key={y}
       d={`M${cx+side*(shoulder+9)} ${y}l${side*(-11-(i%2)*7)} 10`}
       stroke={metal} strokeWidth="2" opacity=".58"/>)}</g>;
   })}
  </g>
  <path d={'M8 0V'+h+' M'+(w-8)+' 0V'+h} stroke="#68808a" opacity=".28" strokeWidth="2"/>
  <rect x="11" y="0" width="10" height={h} fill={paint('rail')} opacity=".85"/>
  <rect x={w-21} y="0" width="10" height={h} fill={paint('rail')} opacity=".85"/>
  <path d={'M'+(cx-12)+' 0V'+h+' M'+(cx+12)+' 0V'+h} stroke="#435963" strokeWidth="2" opacity=".35"/>
  <path d={'M'+cx+' 0V'+h} stroke="#0a1119" strokeWidth="19" opacity=".68"/>
  <path d={'M'+cx+' 0V'+h} stroke={accent} strokeWidth="2" opacity=".16"/>
  {joints.map(y=><g key={y} opacity=".52">
   <path d={'M20 '+(y-5)+'H'+(cx-24)+'L'+(cx-17)+' '+y+'H'+(cx+17)+'L'+(cx+24)+' '+(y-5)+'H'+(w-20)} stroke="#51636b" strokeWidth="1" fill="none"/>
   <path d={'M20 '+(y-3)+'H'+(cx-25)+' M'+(cx+25)+' '+(y-3)+'H'+(w-20)} stroke="#040a0f" strokeWidth="3"/>
  </g>)}
  {/* Recessed module bays use the graph's actual columns and never introduce fake routes. */}
  {bays.map((n,i)=>{
    const x=n.x-bayWidth/2,y=n.y-53,hh=bayBottom-y;
    return <g key={n.id} data-chamber-bay={n.id}>
     <path d={chamfer(x-3,y-3,bayWidth+6,hh+6,13)} fill="#070d13" stroke="#384952" strokeWidth="1.5"/>
     <path d={chamfer(x,y,bayWidth,hh,11)} fill={paint('bayWall')} fillOpacity=".83" stroke={metal} strokeOpacity=".58"/>
     <path d={chamfer(x+7,y+7,bayWidth-14,hh-14,8)} fill={paint('bayFloor')} fillOpacity=".46" stroke="#68808a" strokeOpacity=".34"/>
     <path d={`M${x+7} ${y+22}V${y+hh-20} M${x+bayWidth-7} ${y+22}V${y+hh-20}`} stroke="#03080c" strokeWidth="3"/>
     <path d={`M${x+9} ${y+26}V${y+hh-24} M${x+bayWidth-9} ${y+26}V${y+hh-24}`} stroke={metal} strokeOpacity=".5"/>
     {[0,1,2].map(j=><g key={j} transform={`translate(${n.x} ${n.y+j*110})`}>
      <path d={`M${-bayWidth/2+8} -15H-26 M26 -15H${bayWidth/2-8} M${-bayWidth/2+8} 15H-26 M26 15H${bayWidth/2-8}`} stroke="#060c11" strokeWidth="7"/>
      <path d={`M${-bayWidth/2+8} -15H-26 M26 -15H${bayWidth/2-8}`} stroke="#60727a" strokeOpacity=".62" strokeWidth="1.2"/>
     </g>)}
     <path d={`M${x+14} ${y+6}H${x+bayWidth-14}`} stroke={accent} strokeOpacity=".56" strokeWidth="1.5" strokeDasharray={i===0?'9 4':i===1?'3 4':'1 4'}/>
    </g>;
  })}
  {doctrines.map(n=>{
    const x=n.x-branchWidth/2,y=n.y-44,hh=h-y-14;
    return <g key={n.id} data-chamber-doctrine={n.id}>
     <path d={chamfer(x,y,branchWidth,hh,17)} fill={paint('bayWall')} fillOpacity=".67" stroke="#49616b" strokeOpacity=".64"/>
     <path d={chamfer(x+7,y+7,branchWidth-14,hh-14,13)} fill="none" stroke={metal} strokeOpacity=".46"/>
     <path d={`M${x+16} ${y+8}H${x+branchWidth-16}`} stroke={n.state==='owned'?accent:metal} strokeOpacity=".7" strokeWidth="2"/>
     {/* Structural mounts are centered on the actual talent rows; no extra graph edges. */}
     {nodes.filter(t=>t.y>n.y&&Math.abs(t.x-n.x)<branchWidth/2).map(t=>{
      const rw=t.family==='capstone'?(compact?40:44):compact?36:40;
      const left=x+12,right=x+branchWidth-12;
      const railY=t.y+16;
      return <g key={t.id} opacity={t.state==='owned'?.84:.52}>
       {t.x-rw>left&&<path d={`M${left} ${railY+12}L${left+8} ${railY}H${t.x-rw}`} fill="none" stroke="#050b11" strokeWidth="7"/>}
       {t.x+rw<right&&<path d={`M${right} ${railY+12}L${right-8} ${railY}H${t.x+rw}`} fill="none" stroke="#050b11" strokeWidth="7"/>}
       {t.x-rw>left&&<path d={`M${left} ${railY+10}L${left+8} ${railY-2}H${t.x-rw}`} fill="none" stroke={metal} strokeWidth="1.2"/>}
       {t.x+rw<right&&<path d={`M${right} ${railY+10}L${right-8} ${railY-2}H${t.x+rw}`} fill="none" stroke={metal} strokeWidth="1.2"/>}
       <path d={`M${t.x-10} ${t.y-rw-8}h20`} stroke={t.state==='owned'?accent:metal} strokeWidth="2" strokeDasharray="3 4"/>
      </g>;
     })}
    </g>;
  })}
  <ellipse cx={core?.x??cx} cy={core?.y??70} rx={Math.min(136,w/2-12)} ry="106" fill={paint('coreGlow')}/>
  {core&&<g transform={`translate(${core.x} ${core.y})`} className="sav3-chamber-reactor" fill="none">
   <path d={coreHousing} fill="#03080c" stroke="#04070b" strokeWidth="5" transform="translate(0 5)"/>
   <path d={coreHousing} fill={paint('frame')} stroke={metal} strokeWidth="1.7"/>
   {identity==='alpha'?<g fill="#211916" stroke="#ba8658" strokeWidth="1">
    <path d="M-82 -30l13 -17 14 17 -4 46 -14 7 -8 -18Z M82 -30l-13 -17 -14 17 4 46 14 7 8 -18Z"/>
    <path d="M-84 -13h15v4h-15z M84 -13h-15v4h15z" fill="#ce9660"/>
   </g>:identity==='cnc'?<g fill={paint('steel')} stroke="#7796aa">
    <path d="M-84 -31h22v62h-22z M84 -31h-22v62h22z"/>
    <path d="M-79 -23h10m-10 6h10m-10 6h10m-10 6h10m-10 6h10m-10 6h10m-10 6h10m-10 6h10 M79 -23h-10m10 6h-10m10 6h-10m10 6h-10m10 6h-10m10 6h-10m10 6h-10m10 6h-10" opacity=".55"/>
   </g>:<path d="M-78 -29Q-88 3 -67 33 M78 -29Q88 3 67 33" stroke="#978cbd" strokeWidth="3" opacity=".52"/>}
   <g data-chamber-core-signature={identity} stroke={accent} strokeWidth="2" opacity=".79">
    {identity==='alpha'?<path d="M-71 -30l14 -15m-21 24 15 -15m-15 53 15 15m134 -62 -14 -15m21 24 -15 -15m15 53 -15 15"/>
     :identity==='cnc'?<path d="M-73 -42h11v-9h10m-23 87h13v10h10m125 -88h-11v-9h-10m23 87h-13v10h-10"/>
     :<path d="M-13 -68Q-65 -64 -70 -17M13 -68Q65 -64 70 -17M-70 17Q-65 64 -13 68M70 17Q65 64 13 68"/>}
   </g>
   <path d={chamfer(-61,-59,122,118,19)} fill="#09121b" stroke={metal} strokeWidth="1.2"/>
   <circle className="sav3-chamber-idle-light" r="66" fill={paint('reactorLight')} stroke="none"/>
   <path d="M-67 -25H-57M57 -25H67M-67 25H-57M57 25H67" stroke={accent} strokeWidth="2" opacity=".8"/>
   <circle r="61" stroke="#0a1017" strokeWidth="8"/><circle r="59" stroke={accent} strokeOpacity=".35" strokeWidth="1.5"/>
   <circle r="65" stroke={accent} strokeOpacity=".28" strokeDasharray="2 9"/>
   {[0,90,180,270].map(a=><g key={a} transform={`rotate(${a})`}><path d="M-12 -53L-8 -60H8L12 -53" stroke="#77868a" strokeWidth="2"/><path d="M-5 -58H5" stroke={accent} strokeWidth="2"/></g>)}
   <path className="sav3-chamber-core-current" d={identity==='alpha'?'M-55 -44L-66 -20M55 -44L66 -20M-55 44L-66 20M55 44L66 20':identity==='cnc'?'M-40 -61H40M-40 61H40':'M-44 -53Q0 -76 44 -53M-44 53Q0 76 44 53'} stroke={accent} strokeWidth="2" strokeLinecap="round"/>
   {confirmed&&<g data-chamber-core-confirmed={identity}>
    <path d={coreHousing} className="sav3-chamber-core-confirm" stroke={accent} strokeWidth="3.4" pathLength="1"/>
    <circle className="sav3-chamber-unlock" r="65" stroke={accent} strokeWidth="3"/>
   </g>}
  </g>}
  <g className="sav3-chamber-conduits" fill="none" strokeLinecap="round" strokeLinejoin="round">
   <path d={conduitChannels} stroke="#42545d" strokeWidth="6.5" opacity=".52"/>
   <path d={conduitChannels} stroke="#080f16" strokeWidth="4.5"/>
   {liveConduitChannels&&<path d={liveConduitChannels} stroke={accent} strokeWidth="3" opacity=".24"/>}
   {edges.filter(e=>e.acquired).map(e=><path key={e.key} d={e.d} className="sav3-chamber-charge" stroke={accent} strokeWidth="3.5" pathLength="1"/>)}
  </g>
  {nodes.map(n=>{
   const r=n.family==='core'?(compact?44:46):n.family==='capstone'?(compact?37:41):compact?32:36;
   const tone=n.state==='owned'?accent:n.state==='available'?'#d7ae68':'#536673';
   return <g key={n.id} data-chamber-node={n.id} transform={'translate('+n.x+' '+n.y+')'} className={'sav3-chamber-socket '+n.state+(n.selected?' selected':'')+(n.acquired?' acquired':'')}>
    {n.state==='owned'&&<circle r={r+16} fill={paint('socketLight')}/>}
    {n.acquired&&n.state==='owned'&&<g fill="none">
     {/* Socket-level confirmation remains in view when the opened inspector has scrolled the core away. */}
     <path className="sav3-chamber-socket-confirm" stroke={accent} strokeWidth="3" pathLength="1"
      d={chamfer(-r-10,-r-10,2*r+20,2*r+20,12)}/>
     <circle className="sav3-chamber-unlock" r={r+10} stroke="#c4f9ef" strokeWidth="3"/>
    </g>}
    {n.family==='upgrade'?<path d={chamfer(-r-8,-r-6,2*r+16,2*r+12,10)} fill={paint('steel')} stroke={metal} strokeOpacity=".7"/>:
     n.family==='capstone'||n.family==='doctrine'?<path d={`M0 ${-r-12}L${r+10} -18V18L0 ${r+12}L${-r-10} 18V-18Z`} fill={paint('steel')} stroke={tone} strokeOpacity=".72"/>:null}
    <path d={`M${-r-13} -8 H${-r-5} V8 H${-r-13} Z M${r+5} -8 H${r+13} V8 H${r+5} Z`} fill={paint('steel')} stroke="#526069" strokeWidth=".8"/>
    <circle r={r+7} fill="#090f15" stroke="#35464f" strokeWidth="1.2"/>
    <circle r={r+5} fill={paint('steel')} stroke="#080f15" strokeWidth="1.1"/>
    <circle r={r+2} fill={paint('socket')} stroke={tone} strokeOpacity={n.state==='locked'?.36:.7} strokeWidth="1"/>
    {[0,90,180,270].map(a=><rect key={a} x="-2" y={-r-6} width="4" height="5" rx=".75" fill={tone} opacity={n.state==='locked'?.24:.8} transform={'rotate('+a+')'}/>)}
    {n.selected&&<circle className="sav3-chamber-focus" r={r+8.5} fill="none" stroke="#e9d8a8" strokeWidth="1" strokeDasharray="3 5" opacity=".78"/>}
   </g>;
  })}
 </svg></div>;
}
