import { useState, type SyntheticEvent, type CSSProperties } from "react";
import { PawPrint } from "lucide-react";
import { FIELD_HONOR } from "../data/fieldContracts";
import { FALLBACK_PORTRAIT } from "../data/units";
import type { PlayerIdentity } from "../host/identity";
import { resolveIdentityArt, type IdentityArtVariant } from "../host/identityArt";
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
  const identity=supplied||current,c=identity.cosmetic,active=!historical&&!!c?.confirmed;
  const presentable=(url:string|undefined)=>url&&!/(?:^|\/)ah\.png(?:[?#]|$)/i.test(url)?url:"";
  const legacy=(active?presentable(c.skinUrl):"")||(!historical?presentable(identity.portraitUrl):"")||presentable(fallbackUrl)||FALLBACK_PORTRAIT;
  const skinKey=identity.equippedBattleSkinKey||undefined;
  // Historical unit portraits without a frozen skin key stay on their frozen art.
  const resolved=variant==="full-body"||historical?{}:resolveIdentityArt({skinKey},{variant},!supplied);
  const raw=resolved.src||resolved.fallbackSrc||legacy;
  const frame=active?c.frameUrl:"";
  const [failed,setFailed]=useState<Record<string,boolean>>({});
  const available=(url:string)=>url&&!failed[url]?url:"";
  const fail=(url:string)=>()=>setFailed(prev=>({...prev,[url]:true}));
  const src=available(raw)||available(resolved.fallbackSrc||"")||available(FALLBACK_PORTRAIT);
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
export function PlayerIdentityCard() {
  const identity=useBattleStore(s=>s.identity);
  const honor=useBattleStore(s=>s.progression?.fieldOps?.fieldContracts?.honor);
  return <div className="t-id-card" aria-label="Player identity"><CommanderPortrait />
    <div className="t-id-copy"><strong>{identity.unitName}</strong><small>{identity.summary}</small>
      {honor?<small className="t-field-contract-honor">Field Honor · {FIELD_HONOR}</small>:null}
    </div></div>;
}
