/*!
 * Alpha Husky — Cinematic Sanctum V1.1 Shared Visual Standard (MIT License)
 * Single source of truth for per-skin anchors, canonical Day/Night faction environments,
 * Day/Night aura calibration, typography, spacing, and mobile performance fallbacks.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.AlphaSanctumStandard = factory();
  }
}(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";
  var STANDARD = {
  "version": "1.1.0",
  "standard": "ALPHA_HUSKY_CINEMATIC_SANCTUM_V1_1",
  "baselineSha": "b36f0424da9e2b3badd8009cb7a44d02a23bcd80",
  "skins": {
    "iron_howler": {
      "label": "Iron Howler",
      "sourceSize": [
        425,
        512
      ],
      "scale": 1,
      "offsetX": 0,
      "offsetY": 4,
      "groundY": 0.965,
      "contactShadowWidth": 0.56,
      "bottomFadePx": 42,
      "rimBias": {
        "x": -0.65,
        "y": -0.75
      }
    },
    "ghost_ledger_alpha": {
      "label": "Ghost Ledger Alpha",
      "sourceSize": [
        366,
        512
      ],
      "scale": 0.97,
      "offsetX": 0,
      "offsetY": 6,
      "groundY": 0.97,
      "contactShadowWidth": 0.66,
      "bottomFadePx": 48,
      "rimBias": {
        "x": 0.55,
        "y": -0.8
      }
    },
    "dominion_alpha": {
      "label": "Dominion Alpha",
      "sourceSize": [
        507,
        512
      ],
      "scale": 1.01,
      "offsetX": -2,
      "offsetY": 4,
      "groundY": 0.965,
      "contactShadowWidth": 0.62,
      "bottomFadePx": 44,
      "rimBias": {
        "x": 0,
        "y": -0.9
      }
    },
    "bloodmoon_whisper": {
      "label": "Bloodmoon Whisper",
      "sourceSize": [
        512,
        512
      ],
      "scale": 1,
      "offsetX": -2,
      "offsetY": 5,
      "groundY": 0.968,
      "contactShadowWidth": 0.64,
      "bottomFadePx": 46,
      "rimBias": {
        "x": 0.6,
        "y": -0.78
      }
    },
    "pack_veteran": {
      "label": "Pack Veteran",
      "sourceSize": [
        348,
        512
      ],
      "scale": 0.98,
      "offsetX": 0,
      "offsetY": 3,
      "groundY": 0.962,
      "contactShadowWidth": 0.52,
      "bottomFadePx": 36,
      "rimBias": {
        "x": -0.5,
        "y": -0.85
      }
    },
    "default": {
      "label": "Standard Living Hero",
      "sourceSize": [
        425,
        512
      ],
      "scale": 1,
      "offsetX": 0,
      "offsetY": 4,
      "groundY": 0.965,
      "contactShadowWidth": 0.58,
      "bottomFadePx": 42,
      "rimBias": {
        "x": 0,
        "y": -0.85
      }
    }
  },
  "environments": {
    "frontier": {
      "name": "Frontier Sanctum",
      "bg": "assets/factions/frontier_command_chamber_941.webp",
      "bgMobile": "assets/factions/frontier_command_chamber_720.webp",
      "sigil": "assets/factions/echo_wardens_80.webp",
      "hasArchSky": true,
      "tintDay": "#88d5ef",
      "tintNight": "#3c89b8",
      "lanternNight": "#ffc278",
      "floorToneDay": "rgba(11, 24, 34, 0.56)",
      "floorToneNight": "rgba(4, 10, 18, 0.80)"
    },
    "echo_wardens": {
      "name": "Echo Wardens",
      "bg": "assets/factions/faction_chamber_echo_wardens.webp",
      "sigil": "assets/factions/echo_wardens_80.webp",
      "hasArchSky": false,
      "tintDay": "#6fd4f7",
      "tintNight": "#3589c9",
      "lanternNight": "#8ee6ff",
      "floorToneDay": "rgba(9, 25, 38, 0.54)",
      "floorToneNight": "rgba(4, 11, 20, 0.82)"
    },
    "inner_howl": {
      "name": "Inner Howl",
      "bg": "assets/factions/faction_chamber_inner_howl.webp",
      "sigil": "assets/factions/inner_howl_80.webp",
      "hasArchSky": false,
      "tintDay": "#79e3a1",
      "tintNight": "#2b9e63",
      "lanternNight": "#a8ffbe",
      "floorToneDay": "rgba(9, 28, 22, 0.54)",
      "floorToneNight": "rgba(4, 14, 11, 0.82)"
    },
    "pack_burners": {
      "name": "Pack Burners",
      "bg": "assets/factions/faction_chamber_pack_burners.webp",
      "sigil": "assets/factions/pack_burners_80.webp",
      "hasArchSky": false,
      "tintDay": "#f7b15c",
      "tintNight": "#d96426",
      "lanternNight": "#ffba66",
      "floorToneDay": "rgba(30, 18, 10, 0.56)",
      "floorToneNight": "rgba(16, 7, 4, 0.84)"
    },
    "rogue_byte": {
      "name": "Rogue Byte",
      "bg": "assets/factions/faction_chamber_rogue_byte.webp",
      "sigil": "assets/factions/rogue_byte_80.webp",
      "hasArchSky": false,
      "tintDay": "#f578ad",
      "tintNight": "#c72c74",
      "lanternNight": "#ff9bc6",
      "floorToneDay": "rgba(26, 10, 22, 0.56)",
      "floorToneNight": "rgba(12, 4, 12, 0.84)"
    },
    "neutral": {
      "name": "Unbound Frontier",
      "bg": "assets/factions/faction_chamber_neutral.webp",
      "sigil": "assets/factions/echo_wardens_80.webp",
      "hasArchSky": false,
      "tintDay": "#9bc4d9",
      "tintNight": "#4d7894",
      "lanternNight": "#d4ecfa",
      "floorToneDay": "rgba(12, 22, 30, 0.54)",
      "floorToneNight": "rgba(5, 10, 16, 0.82)"
    }
  },
  "lighting": {
    "day": {
      "topScrim": "linear-gradient(180deg, rgba(6,16,24,0.72) 0%, rgba(6,16,24,0.34) 15%, rgba(6,16,24,0) 30%)",
      "bottomScrim": "linear-gradient(180deg, rgba(6,14,22,0) 58%, rgba(6,14,22,0.52) 78%, rgba(5,12,19,0.92) 100%)",
      "ambientBoost": 0.14,
      "shadowOpacity": 0.58,
      "transitionMs": 420
    },
    "night": {
      "topScrim": "linear-gradient(180deg, rgba(4,10,18,0.82) 0%, rgba(4,10,18,0.36) 16%, rgba(4,10,18,0) 32%)",
      "bottomScrim": "linear-gradient(180deg, rgba(4,9,16,0) 54%, rgba(4,9,16,0.64) 76%, rgba(3,8,14,0.96) 100%)",
      "ambientBoost": 0.22,
      "shadowOpacity": 0.78,
      "transitionMs": 420
    }
  },
  "auras": {
    "none": null,
    "alpha_signal_core": {
      "label": "Alpha Signal Core",
      "rarity": "epic",
      "core": "#58d4ff",
      "mid": "#1b8ec9",
      "deep": "#072c4a",
      "rim": "#c4f3ff",
      "particleStyle": "wisp",
      "speed": 0.92,
      "particleCount": 18,
      "day": {
        "diffusionAlpha": 0.22,
        "rimAlpha": 0.25,
        "backingAlpha": 0.24,
        "rimWidthPx": 2.6,
        "diffusionPx": 5.2,
        "floorAlpha": 0.2
      },
      "night": {
        "diffusionAlpha": 0.2,
        "rimAlpha": 0.22,
        "backingAlpha": 0.08,
        "rimWidthPx": 2.4,
        "diffusionPx": 5.8,
        "floorAlpha": 0.24
      }
    },
    "prime_signal_aura": {
      "label": "Prime Signal Aura",
      "rarity": "legendary",
      "core": "#ffcb5c",
      "mid": "#d6841c",
      "deep": "#542a04",
      "rim": "#fff0c4",
      "particleStyle": "mote",
      "speed": 0.85,
      "particleCount": 20,
      "day": {
        "diffusionAlpha": 0.24,
        "rimAlpha": 0.21,
        "backingAlpha": 0.26,
        "rimWidthPx": 2.6,
        "diffusionPx": 5.4,
        "floorAlpha": 0.22
      },
      "night": {
        "diffusionAlpha": 0.21,
        "rimAlpha": 0.23,
        "backingAlpha": 0.09,
        "rimWidthPx": 2.4,
        "diffusionPx": 5.8,
        "floorAlpha": 0.25
      }
    },
    "bloodmoon_aura_v1": {
      "label": "Bloodmoon Aura",
      "rarity": "mythic",
      "core": "#eb4272",
      "mid": "#9c1640",
      "deep": "#3b0517",
      "rim": "#ffb5ca",
      "particleStyle": "ember",
      "speed": 1.05,
      "particleCount": 20,
      "day": {
        "diffusionAlpha": 0.25,
        "rimAlpha": 0.21,
        "backingAlpha": 0.24,
        "rimWidthPx": 2.6,
        "diffusionPx": 5.5,
        "floorAlpha": 0.22
      },
      "night": {
        "diffusionAlpha": 0.23,
        "rimAlpha": 0.3,
        "backingAlpha": 0.1,
        "rimWidthPx": 2.5,
        "diffusionPx": 6,
        "floorAlpha": 0.26
      }
    },
    "moon_static_aura": {
      "label": "Moon Static",
      "rarity": "rare",
      "core": "#b8dcff",
      "mid": "#5d8cd1",
      "deep": "#142447",
      "rim": "#eef7ff",
      "particleStyle": "spark",
      "speed": 1.18,
      "particleCount": 16,
      "day": {
        "diffusionAlpha": 0.2,
        "rimAlpha": 0.26,
        "backingAlpha": 0.3,
        "rimWidthPx": 2.5,
        "diffusionPx": 4.8,
        "floorAlpha": 0.18
      },
      "night": {
        "diffusionAlpha": 0.19,
        "rimAlpha": 0.21,
        "backingAlpha": 0.08,
        "rimWidthPx": 2.3,
        "diffusionPx": 5.4,
        "floorAlpha": 0.22
      }
    },
    "inner_howl": {
      "label": "Inner Howl",
      "rarity": "faction",
      "core": "#75eb8c",
      "mid": "#279952",
      "deep": "#08361c",
      "rim": "#d6ffdc",
      "particleStyle": "wisp",
      "speed": 0.82,
      "particleCount": 16,
      "day": {
        "diffusionAlpha": 0.22,
        "rimAlpha": 0.25,
        "backingAlpha": 0.25,
        "rimWidthPx": 2.5,
        "diffusionPx": 5,
        "floorAlpha": 0.19
      },
      "night": {
        "diffusionAlpha": 0.19,
        "rimAlpha": 0.21,
        "backingAlpha": 0.08,
        "rimWidthPx": 2.3,
        "diffusionPx": 5.5,
        "floorAlpha": 0.23
      }
    },
    "rogue_byte": {
      "label": "Rogue Byte",
      "rarity": "faction",
      "core": "#f7548e",
      "mid": "#ad2162",
      "deep": "#3d0826",
      "rim": "#ffc7de",
      "particleStyle": "shard",
      "speed": 1.12,
      "particleCount": 16,
      "day": {
        "diffusionAlpha": 0.23,
        "rimAlpha": 0.25,
        "backingAlpha": 0.24,
        "rimWidthPx": 2.5,
        "diffusionPx": 5,
        "floorAlpha": 0.19
      },
      "night": {
        "diffusionAlpha": 0.2,
        "rimAlpha": 0.22,
        "backingAlpha": 0.08,
        "rimWidthPx": 2.4,
        "diffusionPx": 5.5,
        "floorAlpha": 0.24
      }
    },
    "echo_wardens": {
      "label": "Echo Wardens",
      "rarity": "faction",
      "core": "#69d1fa",
      "mid": "#3173b0",
      "deep": "#0c2442",
      "rim": "#d8f5ff",
      "particleStyle": "mote",
      "speed": 0.78,
      "particleCount": 16,
      "day": {
        "diffusionAlpha": 0.22,
        "rimAlpha": 0.25,
        "backingAlpha": 0.27,
        "rimWidthPx": 2.5,
        "diffusionPx": 5,
        "floorAlpha": 0.19
      },
      "night": {
        "diffusionAlpha": 0.19,
        "rimAlpha": 0.21,
        "backingAlpha": 0.08,
        "rimWidthPx": 2.3,
        "diffusionPx": 5.4,
        "floorAlpha": 0.23
      }
    },
    "pack_burners": {
      "label": "Pack Burners",
      "rarity": "faction",
      "core": "#ffa742",
      "mid": "#c44914",
      "deep": "#4a1404",
      "rim": "#ffe2b8",
      "particleStyle": "ember",
      "speed": 1.08,
      "particleCount": 18,
      "day": {
        "diffusionAlpha": 0.23,
        "rimAlpha": 0.26,
        "backingAlpha": 0.24,
        "rimWidthPx": 2.6,
        "diffusionPx": 5.2,
        "floorAlpha": 0.21
      },
      "night": {
        "diffusionAlpha": 0.21,
        "rimAlpha": 0.23,
        "backingAlpha": 0.08,
        "rimWidthPx": 2.4,
        "diffusionPx": 5.6,
        "floorAlpha": 0.25
      }
    }
  },
  "tokens": {
    "typography": {
      "display": "'Cinzel', 'Georgia', 'Times New Roman', serif",
      "ui": "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
      "mono": "ui-monospace, 'SFMono-Regular', Menlo, monospace"
    },
    "spacing": {
      "minTouchPx": 44,
      "safeInlinePx": 12,
      "compactInlinePx": 10,
      "dockHeightPx": 60
    },
    "colors": {
      "inkPrimary": "#f3f8fc",
      "inkSecondary": "#c4d6e0",
      "inkMuted": "#93abb8",
      "howlGold": "#f2d38a",
      "howlUnverified": "#9eb3bf",
      "walletLinked": "#62e6a8",
      "walletUnlinked": "#f2b866",
      "surfaceGlass": "rgba(7, 17, 25, 0.76)",
      "surfaceBorder": "rgba(155, 206, 228, 0.20)"
    },
    "performance": {
      "normalSilWidthPx": 96,
      "lowPerfSilWidthPx": 72,
      "normalSilIntervalFrames": 1,
      "lowPerfSilIntervalFrames": 2,
      "lowPerfParticleScale": 0.5
    }
  }
};

  // Exact production UTC light curve from world-map-v3/24v-rc1/js/lunar.mjs
  function utcLight(ms) {
    var day = 86400000;
    var x = Math.min(1, Math.max(0, (Math.abs(((ms % day + day) % day) / 3600000 - 12) - 5) / 2));
    return x * x * (3 - 2 * x);
  }

  function resolvePeriod(nowMs) {
    var ts = Number.isFinite(nowMs) ? nowMs : Date.now();
    var darkness = utcLight(ts);
    var hour = new Date(ts).getUTCHours();
    if (darkness === 0) return "day";
    if (darkness === 1) return "night";
    return hour < 12 ? "dawn" : "dusk";
  }

  // Exact production arch-masked atmospheric SVG from js/hero_atmosphere.mjs
  function buildAtmosphereSvg(period, moonFraction, bloodActive) {
    var palettes = {
      dawn:  ["#df9b83", 0.22, "#f0c4a1", 0.21, "#232e44", 0.12, 0.12],
      day:   ["#c6e2ed", 0.12, "#d9eff7", 0.13, "#a0bacb", 0.05, 0.03],
      dusk:  ["#7f688d", 0.27, "#d98d71", 0.22, "#161d39", 0.17, 0.21],
      night: ["#111e40", 0.54, "#20375c", 0.25, "#071426", 0.33, 0.39]
    };
    var p = palettes[period] || palettes.day;
    var sky = p[0], skyOp = p[1], hor = p[2], horOp = p[3], room = p[4], roomOp = p[5], lantern = p[6];
    var frac = typeof moonFraction === "number" ? moonFraction : 0.72;
    var r = 21, cx = 469, cy = 230, top = cy - r, bottom = cy + r;
    var rx = Math.abs(1 - 2 * frac) * r;
    var outer = 1, inner = frac > 0.5 ? 1 : 0;
    var showMoon = (period === "night" || period === "dusk" || period === "dawn") && frac > 0.012;
    var lit = showMoon
      ? '<circle cx="' + cx + '" cy="' + cy + '" r="63" fill="url(#moonHaze)"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#243b55" opacity=".35"/>' +
        '<path d="M' + cx + ' ' + top + ' A' + r + ' ' + r + ' 0 0 ' + outer + ' ' + cx + ' ' + bottom + ' A' + rx.toFixed(2) + ' ' + r + ' 0 0 ' + inner + ' ' + cx + ' ' + top + ' Z" fill="url(#moonSurface)" opacity="' + (period === "night" ? ".83" : ".57") + '"/>'
      : "";
    var blood1 = bloodActive ? '<ellipse cx="540" cy="250" rx="310" ry="310" fill="url(#blood)"/>' : "";
    var blood2 = bloodActive ? '<ellipse cx="612" cy="740" rx="230" ry="380" fill="url(#blood)" opacity=".6"/>' : "";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1279">' +
      '<defs>' +
      '<filter id="soft"><feGaussianBlur stdDeviation="17"/></filter>' +
      '<mask id="exterior"><path fill="white" filter="url(#soft)" d="M127 856 L128 565 Q121 378 146 279 Q170 195 228 153 L280 124 Q357 99 446 111 Q532 129 608 214 L651 428 L637 770 L597 857 Z"/></mask>' +
      '<linearGradient id="sky" x2="0" y2="1"><stop stop-color="' + sky + '" stop-opacity="' + skyOp + '"/><stop offset=".4" stop-color="' + hor + '" stop-opacity="' + horOp + '"/><stop offset="1" stop-color="' + sky + '" stop-opacity="' + (skyOp * 0.55).toFixed(3) + '"/></linearGradient>' +
      '<radialGradient id="lamp"><stop stop-color="#ffc278" stop-opacity="' + lantern + '"/><stop offset="1" stop-color="#ff9d46" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="moonSurface" cx=".33" cy=".3" r=".73"><stop stop-color="#e3edf1"/><stop offset=".6" stop-color="#aabdc9"/><stop offset="1" stop-color="#849aaa"/></radialGradient>' +
      '<radialGradient id="moonHaze"><stop stop-color="#cce9fc" stop-opacity=".17"/><stop offset="1" stop-color="#bcdcf8" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="blood"><stop stop-color="#a43e42" stop-opacity=".30"/><stop offset="1" stop-color="#a43e42" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<rect width="720" height="1279" fill="' + room + '" opacity="' + roomOp + '"/>' +
      '<g mask="url(#exterior)"><rect x="100" y="90" width="570" height="780" fill="url(#sky)"/>' + lit + blood1 + '</g>' +
      '<ellipse cx="674" cy="526" rx="145" ry="210" fill="url(#lamp)"/>' +
      '<ellipse cx="555" cy="1035" rx="195" ry="112" fill="url(#lamp)" opacity=".40"/>' +
      blood2 + '</svg>';
  }

  function getSkinAnchor(skinId) {
    return STANDARD.skins[skinId] || STANDARD.skins.default;
  }

  function getEnvironment(envId) {
    return STANDARD.environments[envId] || STANDARD.environments.frontier;
  }

  function getAura(auraKey) {
    return Object.prototype.hasOwnProperty.call(STANDARD.auras, auraKey) ? STANDARD.auras[auraKey] : null;
  }

  return {
    STANDARD: STANDARD,
    utcLight: utcLight,
    resolvePeriod: resolvePeriod,
    buildAtmosphereSvg: buildAtmosphereSvg,
    getSkinAnchor: getSkinAnchor,
    getEnvironment: getEnvironment,
    getAura: getAura
  };
}));
