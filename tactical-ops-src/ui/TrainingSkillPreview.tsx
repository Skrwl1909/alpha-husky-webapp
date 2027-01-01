import {memo} from "react";
import type {Cell,CombatUnit,SkillDef} from "../combat/types";
import {inSkillRange,skillGeometryCells,skillNeedsTargetPick} from "../combat/targeting";
import {STATUS_LABEL} from "../combat/effects";
import {tacticalActionImageForSkill} from "./tacticalActionIcons";
import type {CombatFx,TrainingCueKind} from "./combatFxAtlas";

const same=(a:Cell,b:Cell)=>a.c===b.c&&a.r===b.r;
function shapeLabel(skill:SkillDef){
 const g=skill.geometry;
 if(g?.shape==="line")return "Line · "+g.length+" cells";
 if(g?.shape==="cone")return "Cone · "+g.length+" cells";
 if(g?.shape==="chain")return "Chain · ≤"+g.maxTargets+" targets · hop ≤"+g.hopRange;
 if(g?.shape==="radius")return (g.team==="ally"?"Ally":"Enemy")+" radius "+skill.radius+" around target";
 if(skill.targetType==="AREA_RADIUS")return "Enemy radius "+skill.radius+" around target";
 if(skill.targetType.endsWith("AOE"))return "Radius "+skill.radius+" around caster";
 return skill.targetType==="SELF"?"Self":"One target";
}
const roleUnit=(id:string,cell:Cell,team:"ally"|"enemy")=>({id,...cell,team,defeated:false,hp:1,maxHp:2} as CombatUnit);
const percent=(amount:number)=>Math.round(amount*100)+"%";
function describeEffect(skill:SkillDef,mode:"classic"|"realtime"){
 return skill.effects.map(e=>{
   if(e.kind==="damage")return (skill.geometry?.shape==="line"?skill.geometry.scales.map(v=>percent(v*(e.multiplier??1))).join(" / "):percent(e.multiplier??1))+" ATK";
   if(e.kind==="heal")return [e.base?e.base+" HP":null,e.scale?percent(e.scale)+" ATK":null].filter(Boolean).join(" + ")+" heal";
   const v=e.value??0;
   const duration=Math.round((e.duration??1)*(mode==="realtime"?(skill.realtime?.durationScale??1):1)*10)/10;
   const label=e.status==="PACK_GUARDIAN"?"One-use protection":e.status?STATUS_LABEL[e.status]:"Status";
   return label+" "+(e.status==="BLEED"?v+" HP/tick":percent(v))+" · "+duration+(mode==="realtime"?"s":"T");
 }).join(" · ");
}

/** Small illustrative plan icon. Every filled effect tile is produced by the
 * same geometry resolver as a cast. Chain preview uses a marked example, not
 * a prediction of future units, which depend on the actual encounter. */
export const TrainingSkillPreview=memo(function TrainingSkillPreview({skill,compact=false,mode="realtime"}:{skill:SkillDef;compact?:boolean;mode?:"classic"|"realtime"}){
 const caster=roleUnit("example:caster",{c:0,r:0},"ally");
 const aimed=skillNeedsTargetPick(skill);
 const aim={c:aimed?skill.maxRange:0,r:0};
 const chain=skill.geometry?.shape==="chain"?skill.geometry:null;
 const units=chain?[caster,...Array.from({length:chain.maxTargets},(_,i)=>roleUnit("example:"+i,{c:aim.c+i,r:i%2},skill.targetType==="ALLY_SINGLE"?"ally":"enemy"))]:undefined;
 const cells=skillGeometryCells(caster,skill,aim,units,"example:0");
 const span=Math.max(2,skill.maxRange,skill.radius,...cells.map(c=>Math.max(Math.abs(c.c),Math.abs(c.r))));
 const side=span*2+1,dim=side*10;
 const cx=(c:Cell)=>(c.c+span)*10+5,cy=(c:Cell)=>(c.r+span)*10+5;
 const ally=skill.geometry?.shape==="radius"?skill.geometry.team==="ally":skill.targetType.startsWith("ALLY")||skill.targetType==="SELF";
 const groups:{neutral:string[];reach:string[];affected:string[]}={neutral:[],reach:[],affected:[]};
 for(let r=-span;r<=span;r++)for(let c=-span;c<=span;c++){
   const q={c,r},key=cells.some(hit=>same(hit,q))?"affected":aimed&&inSkillRange(caster,q,skill)?"reach":"neutral";
   groups[key].push(`M${cx(q)-4.5} ${cy(q)-4.5}h9v9h-9z`);
 }
 const cooldown=mode==="realtime"?(skill.realtime?.cooldown??skill.cooldownMax):skill.cooldownMax;
 const size=compact?64:108;
 const icon=tacticalActionImageForSkill(skill.id);
 return <div data-training-skill-preview={skill.id} data-shape={skill.geometry?.shape??skill.targetType} style={{display:"flex",alignItems:"center",gap:compact?8:12,minWidth:0,color:"#cfedf5"}}>
  <svg viewBox={`0 0 ${dim} ${dim}`} width={size} height={size} role="img" aria-label={shapeLabel(skill)+(chain?" · Example chained targets":" · Example aim")} focusable="false" style={{flex:"0 0 auto",background:"#102331",border:"1px solid #486e84",borderRadius:4}}>
    {Object.entries(groups).filter(([,p])=>p.length>0).map(([name,p])=><path key={name} d={p.join("")} strokeWidth=".35" fill={name==="affected"?ally?"#7accbd":"#f0c689":name==="reach"?"#2d6586":"#152f40"} stroke={name==="affected"?"#ffdca6":"#395b6c"} />)}
    <rect x={cx(caster)-4} y={cy(caster)-4} width="8" height="8" rx="2" fill="#deeff5" />
    {aimed&&<circle cx={cx(aim)} cy={cy(aim)} r="3.3" fill="none" stroke="#fff" strokeWidth="1.2" />}
    {chain&&cells.length>1&&<><polyline points={cells.map(q=>cx(q)+","+cy(q)).join(" ")} fill="none" stroke="#f4aaff" strokeWidth="1.5" strokeLinejoin="round"/>{cells.map((q,i)=><circle key={q.c+":"+q.r+":"+i} cx={cx(q)} cy={cy(q)} r={2.6-i*.3} fill="#5e2472" stroke="#ffe9ff" strokeWidth=".7"/>)}</>}
  </svg>
  <div style={{display:"grid",gap:2,flex:"1 1 auto",minWidth:0,fontSize:compact?10:13,lineHeight:1.25,overflowWrap:"anywhere"}}>
    <strong style={{display:"flex",alignItems:"center",gap:4,color:"#f1d09a"}}>{icon&&<img alt="" src={icon} loading="lazy" width={compact?15:22} height={compact?15:22} style={{objectFit:"contain"}}/>}{shapeLabel(skill)}</strong>
    <span>{aimed?"Aim "+skill.minRange+"–"+skill.maxRange+" · ":""}CD {cooldown}{mode==="realtime"?"s":"T"}</span>
    <span>{describeEffect(skill,mode)}{chain?" · hops "+chain.scales.map(percent).join(" / "):""}</span>
    <small style={{color:"#93acb9"}}>{chain?"Example only · actual nearby targets":"White: caster · blue: aim · "+(ally?"teal: protected":"gold: affected")}</small>
  </div>
 </div>;
});

const cueColors:Record<TrainingCueKind,string>={sweep:"#c7edff",snare:"#85c8ff",frostlock:"#78cfff",sanctuary:"#77e7c8",cascade:"#dca4ff",dominance:"#edbd69",piercing:"#c9f1ff","spirit-link":"#8ce5cf","guardian-ready":"#dfbc77","guardian-hit":"#ffe1a0"};
type Point={x:number;y:number};
type Projection=(c:number,r:number)=>Point;
const point=(p:Point)=>p.x+" "+p.y;
function areaPaths(cells:readonly Cell[],project:Projection) {
 const occupied=new Set(cells.map(c=>c.c+":"+c.r));
 const fill:string[]=[],border:string[]=[];
 const sides=[{dc:0,dr:-1,a:[-.5,-.5],b:[.5,-.5]},
   {dc:1,dr:0,a:[.5,-.5],b:[.5,.5]},
   {dc:0,dr:1,a:[.5,.5],b:[-.5,.5]},
   {dc:-1,dr:0,a:[-.5,.5],b:[-.5,-.5]}];
 for(const c of cells) {
   const corners=sides.map(edge=>project(c.c+edge.a[0],c.r+edge.a[1]));
   fill.push("M"+corners.map(point).join("L")+"Z");
   for(const edge of sides)if(!occupied.has((c.c+edge.dc)+":"+(c.r+edge.dr)))
     border.push("M"+point(project(c.c+edge.a[0],c.r+edge.a[1]))+"L"+point(project(c.c+edge.b[0],c.r+edge.b[1])));
 }
 return {fill:fill.join(" "),border:border.join(" ")};
}
function sweepArc(caster:Cell,aim:Cell,cells:readonly Cell[],project:Projection) {
 const distance=(c:Cell)=>Math.max(Math.abs(c.c-caster.c),Math.abs(c.r-caster.r));
 const farthest=Math.max(...cells.map(distance));
 const heading=Math.atan2(aim.r-caster.r,aim.c-caster.c);
 const angle=(c:Cell)=>{const raw=Math.atan2(c.r-caster.r,c.c-caster.c)-heading;return Math.atan2(Math.sin(raw),Math.cos(raw));};
 const edge=cells.filter(c=>distance(c)===farthest).sort((a,b)=>angle(a)-angle(b));
 if(edge.length<2)return "";
 // Pull both ends within the real cone and bow the slash toward its true
 // forward edge. A straight edge of a Chebyshev cone must not read as a beam.
 const inset=(c:Cell)=>project(caster.c+(c.c-caster.c)*.64,caster.r+(c.r-caster.r)*.64);
 const centre=edge.reduce((best,c)=>Math.abs(angle(c))<Math.abs(angle(best))?c:best);
 const first=inset(edge[0]),last=inset(edge[edge.length-1]);
 return "M"+point(first)+"Q"+point(project(centre.c,centre.r))+" "+point(last);
}
/** One bounded SVG per confirmed new-skill cast, layered over the existing
 * animation/popup. Area uses the actual resolved footprint (never target 1 as
 * guessed centre). Unit marks require actual positive damage or status. */
export function TrainingCombatCue({effect,units,project,positions}:{effect:CombatFx;units:readonly CombatUnit[];project:(c:number,r:number)=>{x:number;y:number};positions?:Readonly<Record<string,Cell>>}){
 const cue=effect.trainingCue;
 if(!cue)return null;
 // Use the same fractional receiver anchor as the real-time unit sprite.
 // Keep the authoritative resolved area and cast origin on the discrete grid.
 const targets=cue.targets.flatMap(id=>{const u=units.find(q=>q.id===id);if(!u)return [];const at=positions?.[id]??u;return [{id,...project(at.c,at.r)}];});
 if(!targets.length)return null;
 const from=effect.from?project(effect.from.c,effect.from.r):targets[0],color=cueColors[cue.kind];
 const area=cue.footprint?areaPaths(cue.footprint.cells,project):null;
 const path=cue.kind==="cascade"||cue.kind==="spirit-link"||cue.kind==="piercing"||cue.kind==="guardian-ready"?"M"+[from,...targets].map(point).join("L")
   :cue.kind==="sweep"&&cue.footprint&&effect.from?sweepArc(effect.from,cue.footprint.aim,cue.footprint.cells,project):"";
 const anchor=cue.footprint?project(cue.footprint.aim.c,cue.footprint.aim.r):null;
 const duration=Math.min(540,effect.durationMs);
 return <svg data-training-combat-cue={cue.kind} data-confirmed-recipients={targets.length} data-confirmed-area-cells={cue.footprint?.cells.length}
  viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"
  style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none",overflow:"visible",zIndex:24}}>
   <g stroke={color} fill="none" strokeLinecap="round" strokeLinejoin="round">
    <animate attributeName="opacity" values="1;.9;0" keyTimes="0;.45;1" dur={duration+"ms"} fill="freeze"/>
    {area&&<>
      <path d={area.fill} fill={color} fillOpacity={cue.kind==="sanctuary"?.19:.22} stroke="none">
        <animate attributeName="fill-opacity" values=".30;.16;.04" dur={duration+"ms"} fill="freeze"/>
      </path>
      <path d={area.border} strokeWidth={cue.kind==="frostlock"?3:2} vectorEffect="non-scaling-stroke" strokeOpacity=".9">
        <animate attributeName="stroke-opacity" values=".5;1;.2" dur={duration+"ms"} fill="freeze"/>
      </path>
      {anchor&&cue.kind!=="sweep"&&<circle cx={anchor.x} cy={anchor.y} r="1.8" vectorEffect="non-scaling-stroke" strokeWidth="1.5" fill={color} fillOpacity=".5"/>}
    </>}
    {cue.kind==="dominance"&&!area?<circle cx={from.x} cy={from.y} r="4" strokeWidth="2" vectorEffect="non-scaling-stroke">
      <animate attributeName="r" values="1;8;12" dur={duration+"ms"} fill="freeze"/>
    </circle>:null}
    {!!path&&<>
      {cue.kind==="sweep"&&<path d={path} strokeWidth="7" strokeOpacity=".28" vectorEffect="non-scaling-stroke"/>}
      <path d={path} strokeWidth={cue.kind==="cascade"||cue.kind==="spirit-link"?2.5:cue.kind==="guardian-ready"?1.5:4} vectorEffect="non-scaling-stroke" strokeDasharray={cue.kind==="cascade"||cue.kind==="guardian-ready"?"5 2":undefined}/>
    </>}
    {targets.map(({id,x,y},i)=><g key={id} vectorEffect="non-scaling-stroke">
      {cue.kind==="sanctuary"||cue.kind==="guardian-ready"||cue.kind==="guardian-hit"?<>
        <path d={`M${x} ${y-4}l3 1.4v3l-3 2.8-3-2.8v-3z`} strokeWidth="1.4" vectorEffect="non-scaling-stroke" fill="#123a3e" fillOpacity=".48"/>
        {cue.kind==="guardian-hit"?<><circle cx={x} cy={y} r="5" strokeWidth="2.4" vectorEffect="non-scaling-stroke"/><path d={`M${x-2} ${y}l1.2 1.5 2.8-3`} strokeWidth="1.8" vectorEffect="non-scaling-stroke"/></>:cue.kind==="guardian-ready"?<path d={`M${x} ${y-1.5}v3.5M${x-1.3} ${y-.4}l1.3-1.1 1.3 1.1`} strokeWidth="1.6" vectorEffect="non-scaling-stroke"/>:<path d={`M${x-1.3} ${y+.5}h2.6M${x} ${y-1}v3`} strokeWidth="1.6" vectorEffect="non-scaling-stroke"/>}
      </>:cue.kind==="frostlock"||cue.kind==="snare"||cue.kind==="dominance"?<>
        <circle cx={x} cy={y} r="2.8" strokeWidth="1.6" strokeDasharray="2 1" vectorEffect="non-scaling-stroke"/>
        <path d={`M${x-1.8} ${y-1.8}l1.8 3.6 1.8-3.6`} strokeWidth="1.9" vectorEffect="non-scaling-stroke"/>
      </>:<>
        <circle cx={x} cy={y} r={cue.kind==="cascade"||cue.kind==="spirit-link"?Math.max(1.7,3-i*.5):2.6} strokeWidth="1.8" vectorEffect="non-scaling-stroke"/>
        {cue.kind==="spirit-link"?<path d={`M${x-1.2} ${y}h2.4M${x} ${y-1.2}v2.4`} strokeWidth="1.6" vectorEffect="non-scaling-stroke"/>:null}
        {cue.kind==="sweep"&&<path d={`M${x-2} ${y+1.7}l4-3.4`} strokeWidth="2" vectorEffect="non-scaling-stroke"/>}
      </>}
    </g>)}
   </g>
 </svg>;
}
