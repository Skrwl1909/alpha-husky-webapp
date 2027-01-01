import { useState, type SyntheticEvent, type CSSProperties } from "react";
import { PawPrint } from "lucide-react";
import { FIELD_HONOR } from "../data/fieldContracts";
import { FALLBACK_PORTRAIT } from "../data/units";
import type { PlayerIdentity } from "../host/identity";
import { tacticalPortraitArt, tacticalAppearanceName, type IdentityArtVariant, NEUTRAL_IDENTITY_ART } from "../host/identityArt";
import { useBattleStore } from "../store/battleStore";
export function portraitFallback(e:SyntheticEvent<HTMLImageElement>) {
  e.currentTarget.onerror=null; e.currentTarget.src=FALLBACK_PORTRAIT;
}
/** Presentation image only. Missing/failed art never affects player data. */
export function IdentityImage({src,fallbackSrc,className="",emptyIcon=false}:{
  src?:string;fallbackSrc?:string;className?:string;emptyIcon?:boolean;
}) {
  const [failed,setFailed]=useState<ReadonlySet<string>>(()=>new Set());
  const image=[src,fallbackSrc].find(url=>!!url&&!failed.has(url));
  return image?<img key={image} className={className} src={image} alt="" draggable={false}
    onError={()=>setFailed(prev=>new Set([...prev,image]))}/>:emptyIcon?<PawPrint aria-hidden/>:null;
}
/** Composes the equipped appearance/frame. Historical callers supply frozen art. */
export function CommanderPortrait({className="",fallbackUrl,identity:supplied,variant="avatar",historical=false}:{
  className?:string;fallbackUrl?:string;identity?:PlayerIdentity;variant?:IdentityArtVariant|"full-body";historical?:boolean;
}) {
  const current=useBattleStore(s=>s.identity);
  const identity=supplied||current,c=identity.cosmetic;
  const art=tacticalPortraitArt(identity,{fallbackUrl,variant:variant==="full-body"?"fullBody":variant,historical,current:!supplied});
  const active=!historical&&!!c?.confirmed&&art.some(src=>src!==NEUTRAL_IDENTITY_ART);
  const frame=active?c.frameUrl:"";
  const [failed,setFailed]=useState<Record<string,boolean>>({});
  const available=(url:string)=>url&&!failed[url]?url:"";
  const fail=(url:string)=>()=>setFailed(prev=>({...prev,[url]:true}));
  const src=art.find(url=>available(url))||"";
  const fit=active&&src===c.skinUrl?c.fit:{scale:1,offsetX:0,offsetY:0};
  const vars={"--t-skin-scale":fit.scale,"--t-skin-x":fit.offsetX+"px","--t-skin-y":fit.offsetY+"px"} as CSSProperties;
  return <span className={`t-cosmetic-portrait ${className}`} style={vars}
    data-identity-variant={variant} data-frame-key={frame?c.frameKey:undefined} data-cosmetic-confirmed={active?"yes":"no"} aria-hidden="true">
    <span className="t-cosmetic-viewport">{src?<img key={src} className="t-cosmetic-skin" src={src} alt=""
      draggable={false} onError={fail(src)} />:null}</span>
    {available(frame)?<img className="t-cosmetic-frame" src={frame} alt="" onError={fail(frame)} draggable={false}/>:null}
    {frame&&available(c.glowUrl)?<img className="t-cosmetic-frame t-cosmetic-glow" src={c.glowUrl} alt="" onError={fail(c.glowUrl)} draggable={false}/>:null}
    {frame&&available(c.sweepUrl)?<img className="t-cosmetic-frame t-cosmetic-sweep" src={c.sweepUrl} alt="" onError={fail(c.sweepUrl)} draggable={false}/>:null}
  </span>;
}
/** A plain portrait for existing graph nodes, tabs and roster cards. Unlike a
 * CommanderPortrait it does not include a cosmetic frame or animated layer. */
export function CanonicalUnitPortrait({unitId,fallbackUrl,identity:supplied,historical=false,loan=false,className="",variant="avatar"}:{
  unitId:string;fallbackUrl?:string;identity?:PlayerIdentity;historical?:boolean;loan?:boolean;className?:string;variant?:IdentityArtVariant;
}) {
  const current=useBattleStore(s=>s.identity);
  const alpha=unitId==="alpha";
  const identity=supplied||current;
  const choices=alpha?tacticalPortraitArt(identity,{fallbackUrl,historical,loan,variant,current:!supplied&&!historical&&!loan})
    :[fallbackUrl,NEUTRAL_IDENTITY_ART].filter((x):x is string=>!!x);
  const [failed,setFailed]=useState<ReadonlySet<string>>(()=>new Set());
  const image=choices.find(url=>!failed.has(url));
  return image?<img key={image} className={className} src={image} alt="" draggable={false} decoding="async"
    data-canonical-unit-portrait={unitId} onError={()=>setFailed(prev=>new Set([...prev,image]))}/>
    :<PawPrint className={className} aria-hidden/>;
}
export function PlayerIdentityCard() {
  const identity=useBattleStore(s=>s.identity);
  const honor=useBattleStore(s=>s.progression?.fieldOps?.fieldContracts?.honor);
  const name=tacticalAppearanceName(identity,{current:true});
  const summary=name?[name,identity.weaponLabel].filter(Boolean).join("  ·  "):identity.summary;
  return <div className="t-id-card" aria-label="Player identity"><CommanderPortrait />
    <div className="t-id-copy"><strong>{identity.unitName}</strong><small>{summary}</small>
      {honor?<small className="t-field-contract-honor">Field Honor · {FIELD_HONOR}</small>:null}
    </div></div>;
}
