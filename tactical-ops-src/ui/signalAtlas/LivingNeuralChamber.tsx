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
 const accent=heroId==='alpha'?'#79dbe1':heroId==='ally-02'?'#a8b7ee':'#8fc4da';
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
  <ellipse cx={core?.x??cx} cy={core?.y??70} rx={Math.min(136,w/2-12)} ry="106" fill={paint('coreGlow')}/>
  {core&&<g transform={`translate(${core.x} ${core.y})`} className="sav3-chamber-reactor" fill="none">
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
