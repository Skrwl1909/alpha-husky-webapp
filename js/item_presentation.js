// Presentation only. Never use this adapter to determine policy, price or rewards.
(function (global) {
  "use strict";
  const palette = Object.freeze({
    common:    ["Common",    "#b5bec8", 0],
    uncommon:  ["Uncommon",  "#5fe3a1", 0],
    rare:      ["Rare",      "#64b5ff", 1],
    epic:      ["Epic",      "#b286ff", 1],
    legendary: ["Legendary", "#ffd76a", 2],
    mythic:    ["Mythic",    "#ff79c8", 2],
  });
  const entries = Object.fromEntries(Object.entries(palette).map(([key,[label,color,detail]]) =>
    [key,Object.freeze({key,label,color,detail,glow:color + "32"})]));
  function rarity(value) {
    const raw = typeof value === "string" ? value.trim() : "";
    const key = raw.toLowerCase();
    if (Object.hasOwn(entries,key)) return entries[key];
    // A missing or unfamiliar server value gets neutral trim, never a claimed tier.
    const label = /^[\p{L}\p{N}][\p{L}\p{N} _-]{0,31}$/u.test(raw) ? raw : "Unclassified";
    return {key:"unknown",label,color:"#b5bec8",detail:0,glow:"#b5bec832"};
  }
  global.AHItemPresentation = Object.freeze({rarity});
})(window);
