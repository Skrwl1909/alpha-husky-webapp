import {useId} from 'react';

type ChamberNode = {
 id:string; x:number; y:number; family:string; requires:string[];
 state:'owned'|'available'|'locked'; selected:boolean; acquired:boolean;
};
type Props = {width:number;height:number;compact:boolean;heroId:string;nodes:ChamberNode[]};

/** Pure presentation: world-space architecture, conduits and sockets.
 * The existing DOM nodes, SVG status edges and server-owned progression remain authoritative. */
export function LivingNeuralChamber({width:w,height:h,compact,heroId,nodes}:Props){
 const prefix='atlas-chamber-'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
 const id=(name:string)=>prefix+'-'+name;
 const paint=(name:string)=>'url(#'+id(name)+')';
 const cx=w/2;
 const accent=heroId==='alpha'?'#79dbe1':heroId==='ally-02'?'#a8b7ee':'#b6a4ea';
 const metal=heroId==='alpha'?'#ad7950':heroId==='ally-02'?'#8294b2':'#826a9a';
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
 const core=nodes.find(n=>n.family==='core');
 const artHeight=Math.min(h,540);
 return <div className="sav3-chamber" aria-hidden="true"><svg width={w} height={h} viewBox={'0 0 '+w+' '+h} focusable="false">
  <defs>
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
    <stop stopColor="white" stopOpacity=".52"/><stop offset=".6" stopColor="white" stopOpacity=".2"/><stop offset="1" stopColor="white" stopOpacity="0"/>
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
  <image href="/images/tactical_ops/signal_atlas/v3/runtime/backgrounds/atlas_relay_chamber_v3.webp" width={w} height={artHeight} preserveAspectRatio="xMidYMid slice" mask={paint('artMask')}/>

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
   <path d={chamfer(-68,-65,136,130,22)} fill={paint('steel')} fillOpacity=".92" stroke="#637881" strokeWidth="1.5"/>
   <path d={chamfer(-61,-59,122,118,19)} fill="#09121b" stroke={metal} strokeWidth="1.2"/>
   <circle className="sav3-chamber-idle-light" r="66" fill={paint('reactorLight')} stroke="none"/>
   <path d="M-67 -25H-57M57 -25H67M-67 25H-57M57 25H67" stroke={accent} strokeWidth="2" opacity=".8"/>
   <circle r="61" stroke="#0a1017" strokeWidth="8"/><circle r="59" stroke={accent} strokeOpacity=".35" strokeWidth="1.5"/>
   <circle r="65" stroke={accent} strokeOpacity=".28" strokeDasharray="2 9"/>
   {[0,90,180,270].map(a=><g key={a} transform={`rotate(${a})`}><path d="M-12 -53L-8 -60H8L12 -53" stroke="#77868a" strokeWidth="2"/><path d="M-5 -58H5" stroke={accent} strokeWidth="2"/></g>)}
   {nodes.some(n=>n.acquired&&n.state==='owned')&&<circle className="sav3-chamber-unlock" r="65" stroke={accent} strokeWidth="3"/>}
  </g>}
  <g className="sav3-chamber-conduits" fill="none" strokeLinecap="round" strokeLinejoin="round">
   {edges.map(e=><path key={e.key} d={e.d} stroke="#42545d" strokeWidth="7.5" opacity=".65"/>)}
   {edges.map(e=><path key={e.key} d={e.d} stroke="#080f16" strokeWidth="5.5"/>)}
   {edges.filter(e=>e.energized).map(e=><path key={e.key} d={e.d} stroke={accent} strokeWidth="4" opacity=".27"/>)}
   {edges.filter(e=>e.acquired).map(e=><path key={e.key} d={e.d} className="sav3-chamber-charge" stroke="#e2fff8" strokeWidth="3.5" pathLength="1"/>)}
  </g>
  {nodes.map(n=>{
   const r=n.family==='core'?(compact?44:46):n.family==='capstone'?(compact?37:41):compact?32:36;
   const tone=n.state==='owned'?accent:n.state==='available'?'#d7ae68':'#536673';
   return <g key={n.id} data-chamber-node={n.id} transform={'translate('+n.x+' '+n.y+')'} className={'sav3-chamber-socket '+n.state+(n.selected?' selected':'')+(n.acquired?' acquired':'')}>
    {n.state==='owned'&&<circle r={r+16} fill={paint('socketLight')}/>}
    {n.acquired&&n.state==='owned'&&<circle className="sav3-chamber-unlock" r={r+10} fill="none" stroke="#c4f9ef" strokeWidth="3"/>}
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
