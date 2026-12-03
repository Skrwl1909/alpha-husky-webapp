import {FoundationProgressionError,request} from "./foundationProgression";
import type {SceneId} from "../data/op03Narrative";

const MEDIA_PATH="/webapp/tactical-foundation/campaign/cinematics/media";
const MAX_BASE64=4_000_000;

export class CampaignFilmAccessDenied extends Error {}

/** The server revalidates the scene against the account on each read. Never use a static URL fallback. */
export async function loadCampaignFilm(sceneId:SceneId,runId?:string):Promise<Blob>{
  let raw:Record<string,unknown>;
  try {
    raw=await request(MEDIA_PATH,{sceneId,...(runId ? {runId} : {})});
  } catch(error) {
    if(error instanceof FoundationProgressionError && ["http_401","http_403","http_404","unauthorized","auth_required","cinematic_unavailable","cinematic_scene_locked","cinematic_scene_unknown"].includes(error.code))
      throw new CampaignFilmAccessDenied("Scene unavailable");
    throw error;
  }
  if(raw.ok!==true||raw.sceneId!==sceneId||raw.mimeType!=="video/mp4"||
    typeof raw.base64!=="string"||raw.base64.length<32||raw.base64.length>MAX_BASE64)
    throw new Error("Invalid campaign media response");
  const rawBytes=atob(raw.base64);
  if(rawBytes.slice(4,8)!=="ftyp")throw new Error("Unexpected campaign media");
  return new Blob([Uint8Array.from(rawBytes,c=>c.charCodeAt(0))],{type:"video/mp4"});
}
