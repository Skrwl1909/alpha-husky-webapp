import {RT_MAP_LARGE,validateRTMap,type RTMap} from "../combat/realtimeDefense";
import type {Cell} from "../combat/types";
const p=(c:number,r:number)=>({c,r});
const route=(points:[number,number][]):Cell[]=>{let [c,r]=points[0],out=[p(c,r)];for(const [x,y]of points.slice(1)){while(c!==x||r!==y){c+=Math.sign(x-c);r+=Math.sign(y-r);out.push(p(c,r));}}return out;};
export const SPATIAL_TRAINING_MAP_ID="spatial-training-crossing-v1";
export const SPATIAL_PRECISION_TRAINING_MAP_ID="spatial-training-crossing-precision-v1";
/** Explicit, unranked exercise; the canonical campaign map is never mutated. */
export function spatialTrainingMap(precision=false):RTMap{
 const paths={
 north:route([[0,0],[4,0],[4,3],[7,3],[7,4]]),
 center:route([[13,5],[10,5],[10,2],[8,2],[8,5]]),
 south:route([[0,10],[3,10],[3,8],[7,8],[7,6]])
 };
 const relay=p(7,5),blocked=new Set([...Object.values(paths).flat(),relay].map(q=>q.c+','+q.r));
 const map={...structuredClone(RT_MAP_LARGE),id:precision?SPATIAL_PRECISION_TRAINING_MAP_ID:SPATIAL_TRAINING_MAP_ID,...(precision?{thrustPolicy:"diamond" as const}:{}),paths,relay,placementCells:Array.from({length:154},(_,i)=>p(i%14,Math.floor(i/14))).filter(q=>!blocked.has(q.c+','+q.r))};
 validateRTMap(map);return map;
}
