import {useEffect,useRef,useState} from "react";
import {GUIDE_PATH,parseGuideResponse} from "../../js/reward_guide_v1.js";
import {request} from "./foundationProgression";

export type RewardGuideModel=NonNullable<ReturnType<typeof parseGuideResponse>>;
type State={status:"idle"|"loading"|"error"}|{status:"ready";model:RewardGuideModel};

/** Same existing-only read as Reward Guide, initiated by the player. No grants. */
export function useRewardCatalog() {
  const [state,setState]=useState<State>({status:"idle"});
  const generation=useRef(0);
  useEffect(()=>{
    const invalidate=()=>{generation.current++;setState({status:"idle"});};
    window.addEventListener("ah:session-state-changed",invalidate);
    window.addEventListener("storage",invalidate);
    return ()=>{generation.current++;window.removeEventListener("ah:session-state-changed",invalidate);window.removeEventListener("storage",invalidate);};
  },[]);
  const check=async()=>{
    const seq=++generation.current;
    setState({status:"loading"});
    try {
      const model=parseGuideResponse(await request(GUIDE_PATH,{}));
      if(seq===generation.current)setState(model?{status:"ready",model}:{status:"error"});
    } catch {if(seq===generation.current)setState({status:"error"});}
  };
  return {state,check};
}
