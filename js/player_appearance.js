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
    if (key === "hearthkeeper" || privateHearthPath(raw)) return {key:"",name:"",url:DEFAULT_URL,imageUrl:DEFAULT_URL,isDefault:false,fallback:true};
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

  // UI identity is deliberately separate from motion atlases, entitlement and stats.
  // Runtime data supplies an equipped key; this module only projects it into art.
  const NEUTRAL = "/assets/player_identity/unavailable.svg";
  const keyAliases = Object.freeze({default: "lunarhowl", lunarhowl_skin: "lunarhowl", frostborn_skin: "frostborn"});
  const deployedSources = Object.freeze({
    "/assets/skins/lunarhowl_skin.webp": "lunarhowl",
    "/assets/skins/frostborn_skin.webp": "frostborn",
  });
  const normalize = value => {
    const input = text(value).toLowerCase();
    if (!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(input)) return "";
    return owns(keyAliases, input) ? keyAliases[input] : input;
  };
  function registry() { return window.AH_PLAYER_IDENTITY_ART || {}; }
  function staticUrl(raw) {
    const src = staticMedia(raw);
    if (!src || !/\.(?:png|jpe?g|webp|avif|svg)(?:[?#]|$)/i.test(src) ||
        /[\x00-\x20\\]/.test(src)) return "";
    try {
      const url = new URL(src, window.location.origin);
      if (url.username || url.password) return "";
      if (url.origin === window.location.origin && /^\/(?!\/)/.test(url.pathname)) return url.pathname + url.search;
      if (url.protocol === "https:" && url.hostname === "res.cloudinary.com" && !url.port &&
          url.pathname.startsWith("/dnjwvxinh/image/upload/")) return url.href;
    } catch (_) {}
    return "";
  }
  function byUrl(value) {
    const src = staticUrl(value).split(/[?#]/)[0];
    if (!src) return "";
    if (owns(deployedSources, src)) return deployedSources[src];
    return Object.entries(registry()).find(([, a]) =>
      (a.sources || []).some(candidate => staticUrl(candidate).split(/[?#]/)[0] === src))?.[0] || "";
  }
  function recordSkin(p) {
    // Explicit null means Default. An absent field must never be interpreted as Default.
    for (const field of ["skin", "activeSkin", "equippedSkin", "equipped_skin"]) {
      if (owns(p, field) && p[field] !== undefined) return p[field];
    }
    return p.cosmetics?.skin;
  }
  function recordUrl(p, s) {
    return (typeof s === "string" ? [s] : [s?.img, s?.url, s?.previewUrl, s?.preview_url])
      .concat([p.skin_url, p.skinUrl]).map(staticUrl).find(Boolean) || "";
  }
  function skinIdentity(subject) {
    const p = subject && typeof subject === "object" ? subject : {skin: subject};
    const s = recordSkin(p);
    const raw = s && typeof s === "object" ? s.key ?? s.skinKey ?? s.skin_key : s;
    const explicit = normalize(raw) || normalize(p.tacticalEquippedSkinKey) ||
      normalize(p.skinKey) || normalize(p.skin_key) || normalize(p.cosmetics?.skinKey);
    const url = s === null ? "" : recordUrl(p, s);
    return { p, url, key: s === null ? "lunarhowl" : explicit || byUrl(url) };
  }

  // No private visual marker enters the shared skin/stats DTO. Only opt-in
  // owner surfaces can resolve an authenticated own view of Hearthkeeper.
  let selfVisual = null;
  function privateScope() {
    const session = window.__ahAlphaAccountSession || null;
    const bearer = text(session?.sessionToken || session?.session_token);
    const signed = text(window.Telegram?.WebApp?.initData);
    return bearer || signed ? [session, bearer, signed] : null;
  }
  function samePrivateScope(a, b = privateScope()) {
    return !!a && !!b && a.every((part, i) => part === b[i]);
  }
  function acceptPrivateVisual(record, visual, recognition, scope) {
    if (record !== currentRecord() || !samePrivateScope(scope)) return;
    selfVisual = visual?.key === "hearthkeeper" &&
      visual?.img === registry().hearthkeeper?.fullBody &&
      recognition?.key === "heart_of_the_pack" && recognition?.skin === "hearthkeeper" &&
      recognition?.skinEquipped === true ? {record, scope} : null;
  }
  function privateHearthPath(value) {
    const path = staticUrl(value).split(/[?#]/)[0];
    const art = registry().hearthkeeper;
    return !!path && !!art && [art.avatar,art.portrait,art.fullBody].includes(path);
  }
  function privateHearthArt(variant) {
    const allowed = {avatar:"/assets/player_identity/v1/hearthkeeper-avatar.webp",
      portrait:"/assets/player_identity/v1/hearthkeeper-portrait.webp",fullBody:"/assets/skins/hearthkeeper_skin.webp"};
    const src = registry().hearthkeeper?.[variant];
    if (!owns(allowed,variant) || src !== allowed[variant]) return null;
    return {src,fallbackSrc:variant === "fullBody" ? "" : NEUTRAL,skinKey:"hearthkeeper",verified:true};
  }
  function ownHearthArt(record, variant) {
    return selfVisual?.record === record && record === currentRecord() &&
      samePrivateScope(selfVisual?.scope) ? privateHearthArt(variant) : null;
  }

  // Only existing, named live DTO entrypoints may opt in. Never project ownership.
  function equippedHonor(record, namedCurrent) {
    if (namedCurrent !== true || record?.anonymous === true || record?.historical === true || record?.frozen === true) return {};
    const honor = record?.equippedHonor;
    return {
      skin: honor?.skin === "hearthkeeper",
      title: honor?.title === "heart_of_the_pack_title" ? "Heart of the Pack" : "",
      frame: honor?.frame === "heart_of_the_pack_frame" ? "/assets/heart_of_the_pack/frame-256.webp" : "",
      badge: honor?.badge === "heart_of_the_pack_badge" ? "/assets/heart_of_the_pack/badge-64.webp" : "",
    };
  }
  function identity(subject, opts = {}) {
    const { variant = "avatar", historical = false, legacyUrl = "", allowPlaceholder = false } = opts;
    const {p, url, key} = skinIdentity(subject);
    if (opts.privateSelf && !historical) {
      const overlay = ownHearthArt(subject, variant);
      if (overlay) return overlay;
    }
    if (!historical && equippedHonor(subject, opts.namedCurrent).skin) {
      const overlay = privateHearthArt(variant);
      if (overlay) return overlay;
    }
    if (key === "hearthkeeper" || privateHearthPath(url)) {
      const src = allowPlaceholder && variant !== "fullBody" ? NEUTRAL : "";
      return {src,fallbackSrc:NEUTRAL,skinKey:"",verified:false};
    }
    const catalog = registry();
    const art = key && owns(catalog, key) ? catalog[key] : null;
    const legacy = staticUrl(legacyUrl || p.avatar?.img || p.avatarUrl || p.avatar_url);
    if (variant === "fullBody") {
      const matchingLocal = key === "lunarhowl" ? DEFAULT_URL : (owns(localArt,key) ? localArt[key] : "");
      // Never silently publish a different skin on share cards when art is missing.
      // Record-provided skin URLs remain valid for skins with no local full-body still.
      const src = url && (!byUrl(url) || !key || byUrl(url) === key) ? url :
        (key && matchingLocal) || (!historical && !key ? (privateHearthPath(p.heroImg) ? "" : staticUrl(p.heroImg)) : "");
      return { src: src || "", fallbackSrc: "", skinKey: key, verified: !!src && !!(key || url) };
    }
    if (variant !== "avatar" && variant !== "portrait") {
      return {src:"", fallbackSrc:"", skinKey:key, verified:false};
    }
    const authored = staticUrl(art?.[variant] || (variant === "portrait" ? art?.avatar : ""));
    const fallbackSrc = NEUTRAL;
    // A frozen record can keep its own original artwork; never look up someone's current profile.
    // Live old payloads can keep only explicit avatar art, never a full-body projection.
    const knownLegacy = (!key || historical) && (!url || historical) && !byUrl(legacy) && !privateHearthPath(legacy) ? legacy : "";
    const src = authored || knownLegacy || (allowPlaceholder ? fallbackSrc : "");
    return { src, fallbackSrc, skinKey: key, verified: Boolean(authored || knownLegacy) };
  }

  const escape = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function frameClass(value) {
    // Accent hooks are presentation-only and explicit. No derived awards, titles or ownership.
    return text(value) === "standard" ? " ah-player-frame--standard" : "";
  }
  function markup(subject, opts = {}) {
    const own = opts.privateSelf && subject && subject===currentRecord() && !opts.historical;
    const art = own ? ownVisual(opts.variant) : identity(subject, opts);
    const src = art.src || (own && opts.allowPlaceholder && opts.variant!=="fullBody" ? NEUTRAL : "");
    const fallbackSrc = art.fallbackSrc;
    if (!src) return "";
    const variant = opts.variant === "portrait" ? "portrait" : "avatar";
    const extra = text(opts.className);
    const cls = "ah-player-" + variant + frameClass(opts.frame) + (extra ? " " + extra : "");
    return `<img class="${escape(cls)}" data-ah-identity-image data-ah-identity-fallback="${escape(fallbackSrc)}" src="${escape(src)}" alt="${escape(opts.label || "")}" width="${variant === "avatar" ? 128 : 256}" height="${variant === "avatar" ? 128 : 320}" decoding="async" loading="lazy">`;
  }
  function mount(img, subject, opts = {}) {
    if (!img) return;
    const own = opts.privateSelf && subject && subject===currentRecord() && !opts.historical;
    const art = own ? ownVisual(opts.variant) : identity(subject, opts);
    const src = art.src || (own && opts.allowPlaceholder && opts.variant!=="fullBody" ? NEUTRAL : "");
    const fallbackSrc = art.fallbackSrc;
    if (img.dataset.ahIdentityIntended === src && img.dataset.ahIdentityFallback === fallbackSrc) return;
    img.dataset.ahIdentityImage = "";
    img.dataset.ahIdentityFallback = fallbackSrc;
    img.dataset.ahIdentityIntended = src;
    img.hidden = !src;
    if (src) img.setAttribute("src", src); else img.removeAttribute("src");
  }
  window.document?.addEventListener("error", event => {
    const img = event.target;
    if (img?.tagName !== "IMG" || !("ahIdentityImage" in img.dataset)) return;
    const fallback = img.dataset.ahIdentityFallback;
    if (fallback && img.getAttribute("src") !== fallback) img.setAttribute("src", fallback);
    else img.hidden = true;
  }, true);

  function currentRecord() {
    const value = window.__AH_PROFILE_IDENTITY__;
    if (!value || value.session !== (window.__ahAlphaAccountSession || null) ||
        value.telegramUser !== window.Telegram?.WebApp?.initDataUnsafe?.user?.id) return null;
    const token=text(value.session?.sessionToken || value.session?.session_token);
    const signed=text(window.Telegram?.WebApp?.initData);
    if (Object.hasOwn(value,"transportToken") && (value.transportToken!==token || value.signed!==signed)) return null;
    return value.record;
  }

  // Shared Home-only poster policy: boot and Hub use identical bytes from
  // the known, equipped identity. Other representations keep their own art.
  function homePoster(art) {
    if (!art?.verified || !art.src) return "";
    const src = art.src;
    if (!src.startsWith("https://res.cloudinary.com/")) return src;
    const known = registry()[art.skinKey]?.sources || [];
    const base = src.split(/[?#]/)[0];
    if (!known.some(candidate => candidate.split(/[?#]/)[0] === base)) return "";
    return src.replace("/image/upload/f_auto,q_auto/", "/image/upload/")
      .replace("/image/upload/", "/image/upload/pg_1,f_webp,q_auto,c_limit,w_768/");
  }
  // Current owner presentation only. Resolve the actual equipped record through
  // the existing session/auth guard and existing private-self entitlement check.
  // Use only the same canonical skin's approved variants; never substitute
  // Default Alpha merely because one asset cannot be displayed.
  function ownVisual(variant = "avatar") {
    const record = currentRecord();
    if (!record) return {src:"", fallbackSrc:NEUTRAL, skinKey:"", verified:false, format:variant, name:""};
    const body = identity(record, {variant:"fullBody",privateSelf:true});
    const portrait = identity(record, {variant:"portrait",privateSelf:true});
    const avatar = identity(record, {variant:"avatar",privateSelf:true});
    const key = portrait.skinKey || avatar.skinKey || body.skinKey;
    const same = art => !!art?.verified && !!art.src && art.skinKey === key;
    const poster = same(body) ? homePoster(body) : "";
    const candidate = (art, format) => same(art) ? {src:art.src, format} : null;
    const full = poster ? {src:poster,format:"fullBody"} : null;
    const ordered = variant === "fullBody" ? [full,candidate(portrait,"portrait"),candidate(avatar,"avatar")]
      : variant === "portrait" ? [candidate(portrait,"portrait"),candidate(avatar,"avatar"),full]
      : [candidate(avatar,"avatar"),candidate(portrait,"portrait"),full];
    const visible = ordered.filter(Boolean);
    const first = visible[0], second = visible.find(art=>art.src!==first?.src);
    const skin = recordSkin(record);
    const name = key==="hearthkeeper" ? "Hearthkeeper" : text(skin?.name || skin?.label) ||
      (key==="lunarhowl"&&skin===null?"Default":text(key).replaceAll("_"," "));
    return {src:first?.src||"",fallbackSrc:second?.src||NEUTRAL,skinKey:key||"",
      verified:!!first,format:first?.format||variant,fallbackFormat:second?.format||"neutral",name};
  }
  window.AHPlayerIdentity = Object.freeze({ homePoster, ownVisual, resolve: identity, markup, mount, currentRecord, privateScope, samePrivateScope, acceptPrivateVisual, privateHearthArt, ownHearthArt, equippedHonor });

  window.AHPlayerAppearance = Object.freeze({ DEFAULT_URL, isLegacyLogo, usable, resolve });
})();
