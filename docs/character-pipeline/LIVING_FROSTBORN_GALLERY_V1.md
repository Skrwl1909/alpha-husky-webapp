# Living Frostborn 2.5D V1: Skin Gallery spike

The Character → Skins modal is the only opt-in surface. Cosmetic catalogue, ownership, equip, share and all other appearances are unchanged. The existing Frostborn canvas paints first. On eligible Standard views, one local, transparent, 384 × 576 animated AVIF is requested after the static art paints. No rig, atlas, new JavaScript dependency or WebGL context is shipped. The asset is intentionally not preloaded.

The production catalogue supplies `frostborn` with `/assets/skins/frostborn_skin.webp`. Both must match. Lite, Reduced Motion, Save-Data, unsupported decoders, unavailable assets and timeout all retain the existing static art. Changing skins or closing the gallery cancels the visual upgrade. Going to the background also restores the still. The site's automatic Lite policy classifies touch and narrow phones as Lite by default; the phone-sized Standard test explicitly removes that class only in the isolated test, not in production.

Offline provenance: owner-supplied `frostborn_living_v1.glb` SHA-256 `c3e62d5964bad45b5b32ce188f915f681c8abb6a6f3eccee744a495ae2b3229a`. Bake the authored animated tracks and skin weights into 54 transparent frames, spaced 83 ms apart, with a restrained ease-in/out. Keep the source GLB and offline bake tool private. The shipping asset is not the GLB and is not a replacement for a Tactical Ops atlas.

Verification: `node tools/verify_player_armory_browser.mjs` uses the actual app and Skin Gallery with an isolated fixture. It must cover both Standard and Lite on a phone-sized viewport, Reduced Motion, a failed asset and a late response after selection changes. S26 Telegram and Safari compatibility are separate from Chromium QA.
