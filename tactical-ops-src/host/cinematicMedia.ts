import {FoundationProgressionError,request} from "./foundationProgression";
import type {SceneId,StoryCue} from "../data/op03Narrative";

const MEDIA_PATH="/webapp/tactical-foundation/campaign/cinematics/media";
const MAX_BASE64=4_000_000;

export class CampaignFilmAccessDenied extends Error {}

/** The server revalidates the scene against the account on each read. Never use a static URL fallback. */
export type CampaignFilm={film:Blob|null;poster?:Blob;cues?:StoryCue[]};
const bytes=(value:unknown,limit:number)=>{
  if(typeof value!=="string"||value.length<32||value.length>limit)throw new Error("Invalid campaign media");
  return atob(value);
};
export async function loadCampaignFilm(sceneId:SceneId,runId?:string,staticOnly=false):Promise<CampaignFilm>{
  let raw:Record<string,unknown>;
  try {
    raw=await request(MEDIA_PATH,{sceneId,...(runId ? {runId} : {}),...(staticOnly&&sceneId==="dead-air"?{staticOnly:true}:{})});
  } catch(error) {
    if(error instanceof FoundationProgressionError && ["http_401","http_403","http_404","unauthorized","auth_required","cinematic_unavailable","cinematic_scene_locked","cinematic_scene_unknown"].includes(error.code))
      throw new CampaignFilmAccessDenied("Scene unavailable");
    throw error;
  }
  if(raw.ok!==true||raw.sceneId!==sceneId||raw.mimeType!=="video/mp4")throw new Error("Invalid campaign media response");
  let film:Blob|null=null;
  if(!staticOnly){
    const value=bytes(raw.base64,MAX_BASE64);
    if(value.slice(4,8)!=="ftyp")throw new Error("Unexpected campaign media");
    film=new Blob([Uint8Array.from(value,c=>c.charCodeAt(0))],{type:"video/mp4"});
  }
  if(sceneId!=="dead-air")return {film};
  const poster=bytes(raw.posterBase64,180_000);
  if(poster.charCodeAt(0)!==255||poster.charCodeAt(1)!==216||!Array.isArray(raw.cues)||
    raw.cues.length!==2||!raw.cues.every(c=>c&&(c.speaker==="HOWLER"||c.speaker==="COMMS")&&
      typeof c.en==="string"&&c.en.length>0&&c.en.length<150&&Number.isSafeInteger(c.startMs)&&
      Number.isSafeInteger(c.endMs)&&c.startMs>=0&&c.startMs<c.endMs&&c.endMs<=8042))
    throw new Error("Invalid protected campaign captions");
  return {film,poster:new Blob([Uint8Array.from(poster,c=>c.charCodeAt(0))],{type:"image/jpeg"}),cues:raw.cues};
}
