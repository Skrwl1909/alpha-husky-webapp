import {useLayoutEffect,useRef} from "react";
import {drawHowlPressure,type PressureFrame} from "./howlPressure";

export function HowlPressureFx({frame,ms}:{frame:PressureFrame;ms:number}){
  const ref=useRef<HTMLSpanElement>(null);
  // Inputs are a frozen accepted cast, not the live render positions of movers.
  const {origin,step,lo,hi,radius}=frame;
  useLayoutEffect(()=>{
    const anchor=ref.current;
    const parent=anchor?.parentElement;
    const board=anchor?.closest<HTMLElement>(".t-field");
    if(!board||!parent)return;
    return drawHowlPressure(board,{origin,step,lo,hi,radius},ms,on=>{
      if(on)parent.dataset.howlPressure="standard";
      else delete parent.dataset.howlPressure;
    });
  },[origin.x,origin.y,step.x,step.y,lo.x,lo.y,hi.x,hi.y,radius,ms]);
  return <span ref={ref} hidden aria-hidden="true"/>;
}
