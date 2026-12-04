import {useCallback,useEffect,useId,useLayoutEffect,useRef,useState} from "react";
import {ArrowRight,BookOpen,Captions,Pause,Play,SkipForward,Volume2,VolumeX,X,type LucideIcon} from "lucide-react";
import {CAMPAIGN_ORIGIN_SCENES} from "../data/campaignOriginNarrative";
import type {StoryCue,StoryLine} from "../data/op03Narrative";
import {isOriginFilm,loadOriginMedia,OriginMediaDenied,type OriginMediaMode,type OriginSceneId} from "../host/originMedia";
import {CampaignTransmission} from "./CampaignTransmission";

const motionQuery="(prefers-reduced-motion: reduce)";
const preferStatic=()=>window.matchMedia?.(motionQuery).matches??false;
// Approved, already public gameplay scenery only. Never mount it in this view
// until the protected endpoint grants playback. No fallback URL for new assets.
const displaySpeaker=(speaker:StoryLine["speaker"])=>speaker==="HOWLER"?"Howler":"Pack Comms";
type Stage="loading"|"denied"|"unavailable"|"static"|"video";

export function OriginCinematic({sceneId,mode,title,lines,onDone}:{
  sceneId:OriginSceneId;mode:OriginMediaMode;title:string;lines:readonly StoryLine[];onDone:()=>void;
}){
  const heading=useId();
  const modal=useRef<HTMLDialogElement>(null);
  const video=useRef<HTMLVideoElement>(null);
  const dismissal=useRef(onDone);dismissal.current=onDone;
  const left=useRef(false);
  const grant=useRef(false);
  const approved=useRef(lines);approved.current=lines;
  const [staticOnly,setStaticOnly]=useState(()=>!isOriginFilm(sceneId)||preferStatic());
  const [stage,setStage]=useState<Stage>("loading");
  const [source,setSource]=useState<string>();
  const [poster,setPoster]=useState<string>();
  const [cues,setCues]=useState<StoryCue[]>([]);
  const [caption,setCaption]=useState<StoryCue>();
  const [captions,setCaptions]=useState(true);
  const [muted,setMuted]=useState(true);
  const [playing,setPlaying]=useState(false);
  const [ready,setReady]=useState(false);
  const [chrome,setChrome]=useState(true);
  const idle=useRef<number|undefined>(undefined);
  const canHide=stage==="video"&&playing&&ready&&!staticOnly;
  const reveal=useCallback(()=>{
    setChrome(true);
    window.clearTimeout(idle.current);
    if(canHide)idle.current=window.setTimeout(()=>setChrome(false),3_000);
  },[canHide]);
  useEffect(()=>{
    reveal();
    return()=>window.clearTimeout(idle.current);
  },[reveal]);
  const updateCaption=useCallback((time:number)=>{
    const ms=time*1000;
    setCaption(cues.find(c=>ms>=c.startMs&&ms<c.endMs));
  },[cues]);
  useEffect(()=>{
    const player=video.current;
    if(stage!=="video"||staticOnly||!player?.requestVideoFrameCallback)return;
    let frame=0,stop=false;
    const tick:VideoFrameRequestCallback=(_now,metadata)=>{
      if(stop)return;
      updateCaption(metadata.mediaTime);
      frame=player.requestVideoFrameCallback(tick);
    };
    frame=player.requestVideoFrameCallback(tick);
    return()=>{stop=true;player.cancelVideoFrameCallback?.(frame);};
  },[stage,source,staticOnly,updateCaption]);
  const op=sceneId.startsWith("O1")?"01":"02";

  function close(){
    if(left.current)return;
    left.current=true;
    video.current?.pause();
    modal.current?.close?.();
    dismissal.current();
  }
  useLayoutEffect(()=>{
    const dialog=modal.current;
    const focus=document.activeElement;
    try{
      if(!dialog?.showModal)throw new Error("No modal support");
      dialog.showModal();
      dialog.querySelector<HTMLElement>(".c1v-film-head h2")?.focus({preventScroll:true});
    }catch{close();}
    return ()=>{
      if(dialog?.open)dialog.close();
      if(focus instanceof HTMLElement&&focus.isConnected)focus.focus({preventScroll:true});
    };
  },[]);
  useEffect(()=>{
    const mq=window.matchMedia?.(motionQuery);
    const change=()=>{if(mq?.matches)setStaticOnly(true);};
    mq?.addEventListener?.("change",change);
    return ()=>mq?.removeEventListener?.("change",change);
  },[]);
  useEffect(()=>{
    let pending=true;
    let filmUrl:string|undefined;
    if(staticOnly&&grant.current){
      setStage("static");
      return;
    }
    const timer=window.setTimeout(()=>{
      pending=false;
      if(staticOnly)setStage("unavailable");
      else setStaticOnly(true);
    },staticOnly?12_000:30_000);
    void loadOriginMedia(sceneId,mode,staticOnly,approved.current).then(media=>{
      if(!pending||left.current)return;
      if(media.poster){
        setPoster(URL.createObjectURL(media.poster));
      }
      grant.current=true;
      if(!media.film){setStage("static");return;}
      filmUrl=URL.createObjectURL(media.film);
      setSource(filmUrl);
      setCues(media.cues??[]);
      setStage("video");
    }).catch(error=>{
      if(!pending||left.current)return;
      if(error instanceof OriginMediaDenied){setStage("denied");return;}
      if(staticOnly)setStage("unavailable");
      else setStaticOnly(true);
    }).finally(()=>window.clearTimeout(timer));
    return ()=>{
      pending=false;
      window.clearTimeout(timer);
      if(filmUrl)URL.revokeObjectURL(filmUrl);
    };
  },[sceneId,mode,staticOnly]);
  useEffect(()=>()=>{if(poster)URL.revokeObjectURL(poster);},[poster]);
  useEffect(()=>{
    const player=video.current;
    if(stage!=="video"||!player)return;
    player.muted=true;
    void player.play().catch(()=>{/* explicit Play available; timer handles decoder stalls */});
    const visibility=()=>{if(document.hidden)player.pause();};
    document.addEventListener("visibilitychange",visibility);
    return ()=>{player.pause();document.removeEventListener("visibilitychange",visibility);};
  },[source,stage]);
  useEffect(()=>{
    if(stage!=="video"||ready)return;
    const timer=window.setTimeout(()=>setStaticOnly(true),6_000);
    return ()=>window.clearTimeout(timer);
  },[ready,stage]);
  const playable=stage==="video"&&!staticOnly;
  const readable=stage==="static";
  const scene=CAMPAIGN_ORIGIN_SCENES[sceneId];
  const scenery=poster??scene.posterFallback;

  const icon=(Icon:LucideIcon)=><Icon size={19} strokeWidth={1.7} aria-hidden="true" focusable="false"/>;
  const advance=mode==="archive"?"Close scene":"Skip scene";
  return <dialog ref={modal} className="c1v-film" data-origin-cinematic={sceneId}
    data-reading={readable} data-chrome={!canHide||chrome}
    onPointerDown={reveal} onPointerMove={e=>{if(e.pointerType==="mouse")reveal();}}
    onFocusCapture={reveal} onKeyDownCapture={reveal}
    aria-labelledby={heading} onCancel={e=>{e.preventDefault();close();}}>
    <div className="c1v-film-frame">
      <header className="c1v-film-head">
        <div><p>{grant.current && mode==="first" ? scene.titleCard : `OPERATION ${op} · ${mode==="archive"?"ARCHIVE":"CINEMATIC"}`}</p><h2 id={heading} tabIndex={-1}>{grant.current?title:"Campaign scene"}</h2></div>
        <button className="c1v-film-btn" type="button" data-origin-skip aria-label={advance} title={advance} onClick={close}>
          {readable?<>{icon(ArrowRight)}<span>{mode==="archive"?"Close":"Continue"}</span></>:icon(mode==="archive"?X:SkipForward)}
        </button>
      </header>
      {readable||playable?<div className="c1v-film-stage" data-reading={readable} data-ready={ready}>
        <img src={scenery} alt="" aria-hidden="true"/>
        {playable&&source?<video ref={video} src={source} playsInline muted={muted} preload="auto" aria-label={title+" cinematic"}
          onPlaying={()=>{setPlaying(true);setReady(true);}} onPause={()=>setPlaying(false)}
          onCanPlay={()=>setReady(true)} onEnded={close}
          onTimeUpdate={e=>updateCaption(e.currentTarget.currentTime)}
          onSeeked={e=>updateCaption(e.currentTarget.currentTime)}
          onError={()=>setStaticOnly(true)}/>:null}
        {playable&&captions&&caption?<p className="c1v-film-caption" lang="en"><strong>{displaySpeaker(caption.speaker)}</strong><span>{caption.en}</span></p>:null}
      </div>:null}
      <footer className="c1v-film-foot">
        {readable?<CampaignTransmission id={sceneId+"-static"} title={title} lines={lines} replay={false} onComplete={close}/>:null}
        {stage==="loading"?<p role="status" className="c1v-film-status">{staticOnly?"Loading static scene…":"Downloading scene…"}</p>:null}
        {stage==="denied"||stage==="unavailable"?<p role="status" className="c1v-film-status">Scene unavailable. You can continue without it.</p>:null}
        <div className="c1v-film-controls">
          {playable?<><button type="button" className="c1v-film-btn" aria-label={playing?"Pause":"Play"} title={playing?"Pause":"Play"} onClick={()=>{
            const v=video.current;if(!v)return;
            if(playing)v.pause();else void v.play().catch(()=>setStaticOnly(true));
          }}>{icon(playing?Pause:Play)}</button>
          <button type="button" className="c1v-film-btn" aria-label="Sound" title={muted?"Turn sound on":"Mute sound"} aria-pressed={!muted}
            onClick={()=>{if(video.current)video.current.muted=!muted;setMuted(!muted);}}>{icon(muted?VolumeX:Volume2)}</button>
          <button type="button" className="c1v-film-btn" aria-label="Captions" title="Captions" aria-pressed={captions} onClick={()=>setCaptions(!captions)}>{icon(Captions)}</button></>:null}
          {!staticOnly&&(playable||stage==="loading")?<button type="button" className="c1v-film-btn" aria-label="Read instead" title="Read instead" onClick={()=>setStaticOnly(true)}>{icon(BookOpen)}</button>:null}
        </div>
      </footer>
    </div>
  </dialog>;
}
export default OriginCinematic;
