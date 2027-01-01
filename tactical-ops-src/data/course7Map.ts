import {validateRTMap,type RTMap} from "../combat/realtimeDefense";
import type {Cell} from "../combat/types";
import overrides from "./course7Overrides.json";
type EncounterOverride={sourceId:string;extraWave:number;stagger:number;paths?:Record<string,Cell[]>};
const AUTHORED=overrides as Record<number,EncounterOverride>;
/** Server-selected v7 map. Course6 immutable. Reach beyond base three
 * Chebyshev tiles keeps six straight-axis range but tapers its diagonals.
 * The explicit per-encounter route/timing data is authored from matched
 * trials, not computed from a player's chosen roster or placement. */
export function course7Map(base:RTMap,authoredIndex:number):RTMap{
 const m=structuredClone(base);
 m.id="course7-"+m.id;m.thrustPolicy="diamond";
 const override=AUTHORED[authoredIndex];
 if(override){
  if(base.id!==override.sourceId&&!base.id.endsWith("-"+override.sourceId))throw Error("course7_map_source_mismatch");
  if(override.paths){
   m.paths={...m.paths,...structuredClone(override.paths)};
   const blocked=new Set([...Object.values(m.paths).flat(),m.relay].map(p=>p.c+","+p.r));
   m.placementCells=Array.from({length:m.cols*m.rows},(_,i)=>({c:i%m.cols,r:Math.floor(i/m.cols)})).filter(p=>!blocked.has(p.c+","+p.r));
  }
  const perWave=new Map<number,number>();
  m.arrivals=m.arrivals.map(a=>{const q=perWave.get(a.wave)??0;perWave.set(a.wave,q+1);return {...a,atMs:a.atMs+(a.wave-1)*override.extraWave+q*override.stagger};});
 }
 validateRTMap(m);return m;
}
