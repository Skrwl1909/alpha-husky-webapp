// Presentation bridge only. The host owns the shared skin registry, account scope and fallbacks.
export type IdentityArtVariant = "avatar" | "portrait" | "fullBody";
export type IdentityArtSubject = { skinKey?: string | null; equippedSkin?: string | null; skinUrl?: string };
type IdentityArtOptions = { variant: IdentityArtVariant; historical?: boolean; legacyUrl?: string; privateSelf?: boolean; allowPlaceholder?:boolean };
type IdentityArtResult = { src?: string; fallbackSrc?: string; skinKey?: string; verified?:boolean; scopeUnavailable?:boolean; name?:string };
type VisualHost = {
  resolve(subject:IdentityArtSubject, options:IdentityArtOptions):IdentityArtResult;
  currentRecord?():IdentityArtSubject|null;
  ownVisual?(variant:IdentityArtVariant):IdentityArtResult;
  privateScope?():unknown;
  samePrivateScope?(scope:unknown):boolean;
};
type IdentityArtHost = { AHPlayerIdentity?: VisualHost };
const visualHost=()=>typeof window==="undefined"?undefined:(window as unknown as IdentityArtHost).AHPlayerIdentity;

export function resolveIdentityArt(subject:IdentityArtSubject, options:IdentityArtOptions, useCurrent=false):IdentityArtResult {
  const host=visualHost();
  const current=useCurrent?host?.currentRecord?.():null;
  if(useCurrent&&options.privateSelf&&host?.currentRecord&&!current) return {src:NEUTRAL_IDENTITY_ART,fallbackSrc:NEUTRAL_IDENTITY_ART,scopeUnavailable:true};
  // Current private-self artwork is permitted only for the host's validated current
  // record. The accepted own overlay below is separately scoped; arbitrary
  // explicit, frozen and borrowed identities never receive it.
  if(current&&options.privateSelf===true&&!options.historical&&host?.ownVisual)return host.ownVisual(options.variant);
  return host?.resolve(current??subject,{...options,privateSelf:!!current&&options.privateSelf===true&&!options.historical}) ?? {};
}

export const NEUTRAL_IDENTITY_ART="/assets/player_identity/unavailable.svg";
type TacticalAppearance={equippedBattleSkinKey?:string;skinKey?:string;skinUrl?:string;portraitUrl?:string};
export interface TacticalPortraitOptions {variant?:IdentityArtVariant; fallbackUrl?:string;historical?:boolean;loan?:boolean;current?:boolean;}
const presentable=(url:string|undefined)=>url&&!/(?:^|\/)ah\.png(?:[?#]|$)/i.test(url)?url:"";
// Presentation-only, in-memory association. Never attaches private art, scope
// or key to a public DTO, combat unit, save snapshot or serialized operation.
const acceptedOwnVisual=new WeakMap<TacticalAppearance,unknown>();
export function captureOwnVisualScope():unknown{return visualHost()?.privateScope?.();}
const publicKey=(host:VisualHost,subject:IdentityArtSubject)=>host.resolve(subject,{variant:"avatar",privateSelf:false}).skinKey;
const snapshotSubject=(identity:TacticalAppearance)=>({skinKey:identity.equippedBattleSkinKey||identity.skinKey||"",skinUrl:identity.skinUrl});
export function rememberAcceptedOwnVisual(identity:TacticalAppearance,scope:unknown):void{
  const host=visualHost(),record=host?.currentRecord?.();
  if(!host||!record||!scope||!host.samePrivateScope?.(scope))return;
  const key=publicKey(host,snapshotSubject(identity));
  if(!key||key!==publicKey(host,record))return;
  // Only the existing own-only resolver can assert a private appearance. The
  // snapshot's public identity remains untouched and authoritative.
  const own=host.ownVisual?.("avatar");
  if(own?.verified&&own.skinKey==="hearthkeeper")acceptedOwnVisual.set(identity,scope);
}
function acceptedOwnArt(identity:TacticalAppearance,variant:IdentityArtVariant):IdentityArtResult|undefined{
  const scope=acceptedOwnVisual.get(identity),host=visualHost(),record=host?.currentRecord?.();
  if(!scope||!host||!record||!host.samePrivateScope?.(scope))return;
  const key=publicKey(host,snapshotSubject(identity));
  if(!key||key!==publicKey(host,record))return;
  const own=host.ownVisual?.(variant);
  // Recheck current existing entitlement; a later unequip/session change may
  // never reveal the former private overlay via a suspended local run.
  return own?.verified&&own.skinKey==="hearthkeeper"?own:undefined;
}


/** Choose display candidates in order without ever substituting a different
 * owned skin. Loan/historical art belongs to its supplied unit, not the current
 * account. Neutral art is deliberately distinguishable from the default skin. */
export function tacticalPortraitArt(identity:TacticalAppearance,options:TacticalPortraitOptions={}):string[] {
  const {variant="avatar",fallbackUrl,historical,loan,current=false}=options;
  if(historical||loan) return [...new Set([presentable(fallbackUrl),NEUTRAL_IDENTITY_ART].filter(Boolean))];
  const skinKey=identity.equippedBattleSkinKey||identity.skinKey||"";
  const subject=snapshotSubject(identity);
  const art=(!current?acceptedOwnArt(identity,variant):undefined)??resolveIdentityArt(subject,{variant,privateSelf:current},current);
  if(art.scopeUnavailable)return [NEUTRAL_IDENTITY_ART];
  // Current/remembered owner projections already include an approved alternate.
  if(art.src&&art.fallbackSrc&&art.fallbackSrc!==NEUTRAL_IDENTITY_ART)return [...new Set([art.src,art.fallbackSrc,NEUTRAL_IDENTITY_ART])];
  // Try a different *format of the same skin* before neutral. Arbitrary explicit
  // records use their own key; only a remembered own overlay rechecks entitlement.
  const alternateVariant=variant==="avatar"?"portrait":"avatar";
  const alternate=(!current?acceptedOwnArt(identity,alternateVariant):undefined)??resolveIdentityArt(subject,{variant:alternateVariant,privateSelf:current},current);
  const portrait=variant==="fullBody"?((!current?acceptedOwnArt(identity,"portrait"):undefined)??resolveIdentityArt(subject,{variant:"portrait",privateSelf:current},current)):{};
  if(art.scopeUnavailable||portrait.scopeUnavailable||alternate.scopeUnavailable)return [NEUTRAL_IDENTITY_ART];
  const known=!!(skinKey||art.skinKey||portrait.skinKey||alternate.skinKey);
  const unbound=!known&&!art.verified&&!portrait.verified&&!alternate.verified;
  return [...new Set([art.src,art.fallbackSrc===NEUTRAL_IDENTITY_ART?"":art.fallbackSrc,portrait.src,alternate.src,
    known?"":presentable(identity.portraitUrl),unbound?presentable(fallbackUrl):"",NEUTRAL_IDENTITY_ART].filter((x):x is string=>!!x))];
}

/** Rendering only. Normal/default units retain the accepted motion renderer.
 * For an equipped non-default skin lacking/awaiting its own atlas, the
 * canonical standard field model is an explicit fallback: identity portraits
 * remain in the HUD/dock and are never drawn as cropped soldiers on the board.
 * Only audited full-body battle atlases can replace this model. Home posters
 * may themselves be cropped, so neither portrait nor fullBody host formats
 * are valid battle-body evidence. A replay or loan never borrows current art. */
export function tacticalBattleAppearance(identity:TacticalAppearance,{loan=false,historical=false,current=false}:TacticalPortraitOptions={}):{skinKey?:string,fallback?:string[],fieldModel?:boolean}{
  if(loan||historical)return {};
  const explicit=identity.equippedBattleSkinKey||identity.skinKey||"";
  const art=(!current?acceptedOwnArt(identity,"portrait"):undefined)??resolveIdentityArt({skinKey:explicit,skinUrl:identity.skinUrl},{variant:"portrait",privateSelf:current},current);
  if(art.scopeUnavailable)return {fallback:[NEUTRAL_IDENTITY_ART]};
  const key=art.skinKey||explicit;
  if(!key||key==="default"||key==="lunarhowl")return {skinKey:key==="lunarhowl"&&explicit==="default"?"default":key||undefined};
  return {skinKey:key,fieldModel:true,
    fallback:["/images/tactical_ops/alpha_directional/front.png","/images/tactical_ops/alpha.png",NEUTRAL_IDENTITY_ART]};
}

/** Presentation label only. Private recognition is rendered only where the
 * corresponding own appearance is permitted by the same existing resolver. */
export function tacticalAppearanceName(identity:TacticalAppearance,options:TacticalPortraitOptions={}):string {
  if(options.loan||options.historical)return "";
  const art=options.current?resolveIdentityArt(snapshotSubject(identity),{variant:"avatar",privateSelf:true},true):acceptedOwnArt(identity,"avatar");
  return art?.verified?art.name||"":"";
}
