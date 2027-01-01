// Presentation bridge only. The host owns the shared skin registry, account scope and fallbacks.
export type IdentityArtVariant = "avatar" | "portrait" | "fullBody";
export type IdentityArtSubject = { skinKey?: string | null; equippedSkin?: string | null; skinUrl?: string };
type IdentityArtOptions = { variant: IdentityArtVariant; historical?: boolean; legacyUrl?: string; privateSelf?: boolean; allowPlaceholder?:boolean };
type IdentityArtResult = { src?: string; fallbackSrc?: string; skinKey?: string; verified?:boolean; scopeUnavailable?:boolean };
type IdentityArtHost = { AHPlayerIdentity?: { resolve(subject:IdentityArtSubject, options:IdentityArtOptions):IdentityArtResult; currentRecord?():IdentityArtSubject|null } };

export function resolveIdentityArt(subject:IdentityArtSubject, options:IdentityArtOptions, useCurrent=false):IdentityArtResult {
  if (typeof window === "undefined") return {};
  const host=(window as unknown as IdentityArtHost).AHPlayerIdentity;
  const current=useCurrent?host?.currentRecord?.():null;
  if(useCurrent&&options.privateSelf&&host?.currentRecord&&!current) return {src:NEUTRAL_IDENTITY_ART,fallbackSrc:NEUTRAL_IDENTITY_ART,scopeUnavailable:true};
  // Current private-self artwork is permitted only for the host's validated current
  // record. Explicit/frozen and borrowed identities can never inherit this overlay.
  return host?.resolve(current??subject,{...options,privateSelf:!!current&&options.privateSelf===true&&!options.historical}) ?? {};
}

export const NEUTRAL_IDENTITY_ART="/assets/player_identity/unavailable.svg";
type TacticalAppearance={equippedBattleSkinKey?:string;skinKey?:string;skinUrl?:string;portraitUrl?:string};
export interface TacticalPortraitOptions {variant?:IdentityArtVariant; fallbackUrl?:string;historical?:boolean;loan?:boolean;current?:boolean;}
const presentable=(url:string|undefined)=>url&&!/(?:^|\/)ah\.png(?:[?#]|$)/i.test(url)?url:"";

/** Choose display candidates in order without ever substituting a different
 * owned skin. Loan/historical art belongs to its supplied unit, not the current
 * account. Neutral art is deliberately distinguishable from the default skin. */
export function tacticalPortraitArt(identity:TacticalAppearance,options:TacticalPortraitOptions={}):string[] {
  const {variant="avatar",fallbackUrl,historical,loan,current=false}=options;
  if(historical||loan) return [...new Set([presentable(fallbackUrl),NEUTRAL_IDENTITY_ART].filter(Boolean))];
  const skinKey=identity.equippedBattleSkinKey||identity.skinKey||"";
  const art=resolveIdentityArt({skinKey,skinUrl:identity.skinUrl},{variant,privateSelf:current},current);
  // Full-body may have no static approved version; use the same skin portrait.
  const portrait=variant==="fullBody"?resolveIdentityArt({skinKey,skinUrl:identity.skinUrl},{variant:"portrait",privateSelf:current},current):{};
  if(art.scopeUnavailable||portrait.scopeUnavailable)return [NEUTRAL_IDENTITY_ART];
  const known=!!(skinKey||art.skinKey||portrait.skinKey);
  const unbound=!known&&!art.verified&&!portrait.verified;
  // In a host-less fixture an unbound identity can keep its original art. Once
  // a specific equipped skin is known, the neutral asset is the final fallback.
  return [...new Set([art.src,portrait.src,known?"":presentable(identity.portraitUrl),unbound?presentable(fallbackUrl):"",art.fallbackSrc,portrait.fallbackSrc,NEUTRAL_IDENTITY_ART].filter((x):x is string=>!!x))];
}

/** Rendering only. Normal/default units retain the accepted motion renderer.
 * For an equipped non-default skin lacking/awaiting its own atlas, the
 * compact canonical portrait is an intentional identity-preserving fallback.
 * A replay, borrowed unit or unbound visual never borrows the current skin. */
export function tacticalBattleAppearance(identity:TacticalAppearance,{loan=false,historical=false,current=false}:TacticalPortraitOptions={}):{skinKey?:string,fallback?:string[]}{
  if(loan||historical)return {};
  const explicit=identity.equippedBattleSkinKey||identity.skinKey||"";
  const art=resolveIdentityArt({skinKey:explicit,skinUrl:identity.skinUrl},{variant:"portrait",privateSelf:current},current);
  if(art.scopeUnavailable)return {fallback:[NEUTRAL_IDENTITY_ART]};
  const key=art.skinKey||explicit;
  if(!key||key==="default"||key==="lunarhowl")return {skinKey:key==="lunarhowl"&&explicit==="default"?"default":key||undefined};
  return {skinKey:key,fallback:tacticalPortraitArt(identity,{variant:"portrait",current})};
}
