# Expanded Frontier (World Map V3, issue #394)
Candidate, not deployed. Expands the projected world **overview** only. Four canonical regions, 24-view atlases, game-session data, existing entries, all availability rules and V2 fallback stay unchanged. Decorative terrain outside existing polygons does not introduce a route or clickable region.

The private, checksum-verified Visual Lab export from d5900d2362fc supplied the shared world generator and original region geometry. The render keeps the canonical layout and procedural details, grows the physical terrain beyond the visible frame and removes the cutaway base. A single day/night pair and its paired projection are the only new runtime assets. No mesh, render script, authoring files, third-party content or runtime dependencies are included.

The existing game opens the expanded candidate by default in this branch. `?frontier=baseline` keeps the prior V3 composition, and an unavailable or inconsistent expanded asset pair also falls back to that prior V3 overview. The existing `?map_v3=0` and native V2 recovery remain independent. Scene image, labels and sector polygons use a common projected plate. Only two overview images are decoded for the normally selected experience.

QA entry point: `node tools/verify_world_map_v3_native_browser.mjs`. Acceptance still requires original/candidate visual judgement, mobile device performance and owner review in Telegram; Chromium tests use controlled game API responses, not player accounts.
