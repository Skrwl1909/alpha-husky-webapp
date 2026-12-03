import type {StoryCue, StoryLine} from "../data/op03Narrative";
import {FoundationProgressionError, request} from "./foundationProgression";

export type OriginSceneId = "O1-00" | "O1-06" | "O2-00" | "O2-06";
export type OriginMediaMode = "first" | "archive";
export type OriginMedia={poster?:Blob; film?:Blob; cues?:StoryCue[]};
export class OriginMediaDenied extends Error {}

const mediaPath="/webapp/tactical-foundation/campaign/cinematics/media";
const denial=new Set(["http_401","http_403","http_404","unauthorized","auth_required","cinematic_unavailable","cinematic_scene_locked","cinematic_scene_unknown"]);
const invalid=():never=>{throw new Error("Invalid Origin cinematic response");};
const decode=(raw:unknown,cap:number,kind:"video/mp4"|"image/jpeg")=>{
  if(typeof raw!=="string" || raw.length<8 || raw.length>Math.ceil(cap/3)*4)return invalid();
  const decoded=atob(raw);
  if(decoded.length>cap || (kind==="video/mp4"?decoded.slice(4,8)!=="ftyp":
    decoded.charCodeAt(0)!==255||decoded.charCodeAt(1)!==216||decoded.charCodeAt(decoded.length-2)!==255||decoded.charCodeAt(decoded.length-1)!==217))
    return invalid();
  return new Blob([Uint8Array.from(decoded,c=>c.charCodeAt(0))],{type:kind});
};

export function isOriginFilm(id:OriginSceneId){return id==="O1-00"||id==="O2-06";}

export async function loadOriginMedia(sceneId:OriginSceneId,mode:OriginMediaMode,staticOnly:boolean, approved:readonly StoryLine[]):Promise<OriginMedia>{
  let raw:Record<string,unknown>;
  try {
    raw=await request(mediaPath,{sceneId,mode,...(staticOnly?{staticOnly:true}:{})});
  } catch(error) {
    if(error instanceof FoundationProgressionError && denial.has(error.code))throw new OriginMediaDenied();
    throw error;
  }
  if(raw.ok!==true||raw.sceneId!==sceneId)return invalid();
  switch(raw.kind){
    case "fallback":
      return {};
    case "static":
      return {poster:decode(raw.posterBase64,130_000,"image/jpeg")};
    case "film": {
      if(staticOnly||!isOriginFilm(sceneId)||!Array.isArray(raw.cues)||raw.cues.length!==approved.length)return invalid();
      let prior=0;
      const cues=raw.cues.map((candidate,i):StoryCue=>{
        const c=candidate as Partial<StoryCue>|null;
        const line=approved[i];
        if(!c||c.speaker!==line.speaker||c.en!==line.en||typeof c.startMs!=="number"||typeof c.endMs!=="number"||
          !Number.isSafeInteger(c.startMs)||!Number.isSafeInteger(c.endMs)||c.startMs<prior||c.endMs<=c.startMs||c.endMs>25_000)return invalid();
        prior=c.endMs;
        return {speaker:line.speaker,en:line.en,startMs:c.startMs,endMs:c.endMs};
      });
      return {poster:decode(raw.posterBase64,130_000,"image/jpeg"),film:decode(raw.base64,2_700_000,"video/mp4"),cues};
    }
    default:return invalid();
  }
}
