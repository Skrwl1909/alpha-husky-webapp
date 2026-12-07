// Canonical presentation only. Never writes skin ownership, equipment or profile data.
(function () {
  "use strict";
  const DEFAULT_URL = "/assets/skins/lunarhowl_skin.webp";
  const localArt = Object.freeze({
    default: DEFAULT_URL,
    lunarhowl: DEFAULT_URL,
    frostborn: "/assets/skins/frostborn_skin.webp",
  });
  const text = value => typeof value === "string" ? value.trim() : "";
  const keyOf = value => text(value).toLowerCase().replace(/[^\w]+/g, "_").replace(/^_+|_+$/g, "");
  const owns = (o, key) => Object.prototype.hasOwnProperty.call(o, key);

  function isLegacyLogo(raw) {
    return /(?:^|\/)ah\.png(?:[?#]|$)/i.test(text(raw));
  }

  function usable(raw) {
    const url = text(raw);
    return url && !isLegacyLogo(url) && (/^\/(?!\/)/.test(url) || /^https?:\/\//i.test(url)) ? url : "";
  }

  function staticMedia(raw) {
    const url = usable(raw);
    return /\.(?:mp4|webm)(?:$|[?#])/i.test(url) ? "" : url;
  }

  function resolve(record = {}, {hero = null} = {}) {
    const p = record || {};
    // Explicit null is the server's unequipped/default appearance, not a missing field.
    const hasSkin = owns(p, "skin") && p.skin !== undefined;
    const skin = hasSkin ? p.skin : (p.activeSkin ?? p.cosmetics?.skin);
    const key = skin === null ? "default" : keyOf(
      skin?.key || skin?.skinKey || skin?.skin_key ||
      p.tacticalEquippedSkinKey || p.skinKey || p.skin_key ||
      (!hasSkin && hero?.dataset?.skinKey)
    );
    const name = text(skin?.name || skin?.label);
    if (key === "default") return { key, url: DEFAULT_URL, imageUrl: DEFAULT_URL, name: "Default", isDefault:true, fallback:false };

    const raw = (typeof skin === "string" ? [skin] : [skin?.img, skin?.url, skin?.preview_url, skin?.previewUrl]).map(usable).find(Boolean) || "";
    const heroMatches = !hasSkin || (!!key && key === keyOf(hero?.dataset?.skinKey));
    const mirrored = heroMatches ? hero?.getAttribute?.("src") || hero?.currentSrc || hero?.src : "";
    const matchedLocal = owns(localArt, key) ? localArt[key] : "";
    // Use the exact known local version of first-party art. No inferred filenames.
    const localMatch = matchedLocal && text(raw).split(/[?#]/)[0].endsWith("/" + matchedLocal.split("/").at(-1));
    const url = (localMatch ? matchedLocal : usable(raw)) || matchedLocal || usable(mirrored);
    const imageUrl = staticMedia(url) || matchedLocal;
    return {
      key, name, url: url || DEFAULT_URL, imageUrl: imageUrl || DEFAULT_URL,
      isDefault: !key && !url, fallback: !!(key || url) && !imageUrl,
    };
  }

  window.AHPlayerAppearance = Object.freeze({ DEFAULT_URL, isLegacyLogo, usable, resolve });
})();
