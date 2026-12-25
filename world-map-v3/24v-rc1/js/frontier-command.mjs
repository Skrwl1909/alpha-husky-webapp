// One interpretation and binding of the existing Shattered Front projection.
import {parseFront} from './shattered-front.js?v=hybrid-front-v1-runtime1';

export const frontReadDenied = r => [401,403].includes(Number(r?.status??r?.statusCode)) ||
 ['unauthorized','forbidden','http_401','http_403'].includes(String(r?.code??r?.data?.code??r?.message??'').toLowerCase());

export function readyFrontSector(front,id,now=Date.now()/1000){
 if(!front||front.stale||front.syncPending||!(front.resolution>now))return null;
 return front.list.find(sector=>sector.id===id&&sector.active&&sector.missionId)||null;
}

export async function reviewFrontSector({read,open,current,id,expectedMission=null,now=()=>Date.now()/1000}){
 try{
  if(!current())return false;
  const front=parseFront(await read());
  const sector=readyFrontSector(front,id,now());
  if(!current()||!sector||(expectedMission!==null&&sector.missionId!==expectedMission))return false;
  return await open(sector.missionId,()=>current()&&front.resolution>now());
 }catch{return false;}
}
