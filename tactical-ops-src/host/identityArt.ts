// Presentation bridge only. The host owns the shared skin registry and fallbacks.
// With an older/missing host script the Tactical presentation retains its local art.
export type IdentityArtVariant = "avatar" | "portrait";
export type IdentityArtSubject = { skinKey?: string | null; equippedSkin?: string | null };
type IdentityArtOptions = { variant: IdentityArtVariant; historical?: boolean; legacyUrl?: string };
type IdentityArtResult = { src?: string; fallbackSrc?: string; skinKey?: string };
type IdentityArtHost = { AHPlayerIdentity?: { resolve(subject:IdentityArtSubject, options:IdentityArtOptions):IdentityArtResult; currentRecord?():IdentityArtSubject|null } };

export function resolveIdentityArt(subject:IdentityArtSubject, options:IdentityArtOptions, useCurrent=false):IdentityArtResult {
  if (typeof window === "undefined") return {};
  const host=(window as unknown as IdentityArtHost).AHPlayerIdentity;
  return host?.resolve(useCurrent ? host.currentRecord?.() ?? subject : subject,options) ?? {};
}
