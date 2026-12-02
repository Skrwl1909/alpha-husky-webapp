# OP03 Campaign Narrative & Cinematics V1

This frontend-only C1.0 change adds the existing portrait H.264/AAC clips from the Campaign Narrative V1 handoff, with their original bytes and cue times. It includes English and Polish timed captions and text dialogue; the original audio is the supplied soundtrack, not recorded dialogue. There is no runtime Blender dependency.

| Scene | Presentation gate | Exit |
| --- | --- | --- |
| Cold Approach | A newly accepted C1 start for the current run. No request or display before acceptance. Never replay automatically on resume. | Skip or natural end returns to the already accepted battle; no new start. |
| Unverified Record | Optional Watch button only on an eligible/open preview with one completed beat and server `recordAvailable`. | Skip or natural end returns to the same War Table card; only the existing Acknowledge button submits ACK_RECORD. |

Captions are drawn outside the video with the actual playback clock (video frame callback where supported, media events otherwise). The two clips are requested on scene open, not on campaign entry. Both start muted; sound is opt-in. Reduced motion, unsupported playback, media errors and a stalled load use the supplied poster and dialogue. Backgrounding pauses, so the player chooses to resume or skip. The native dialog captures focus, covers combat input, and Escape dismisses the scene rather than the entire game.

Briefing and cleared/defeated dialogue are compact expandable text. Outcome dialogue only appears with the existing receipt check for the active run; no pending or stale response opens anything. The one transient accepted-start presentation cue is cleared on consumption/exit. No auth, API, combat model, economy, retry, flag or progress changes. Dead Air, Signed Report and their future story content are not packaged; the existing read-only comparison and lock remain.

## Reproduce
- `npm ci`; `npm run build:tactical-ops`; check exact bundle/cache reproduction.
- `node tools/verify_tactical_premium_integration.mjs` with a full Git checkout: validates the exact source/asset scope and runs the unchanged Visual Identity and historical C1 verifiers.
- `node tools/verify_campaign_c1_visual_browser.mjs` against the isolated RC1 HTTP fixture used for the prior visual PR, with the private synthetic accounts, canonical worker and the fixture's `POST /test/win` and `POST /test/defeat` endpoints. Point `C1_WEB_ROOT` at this checkout and serve `/images` from its static path. Use Chromium with H.264/AAC enabled. This tests playback, caption language and timing, rejection and authority, keyboard/skip/focus, opt-in discovery, reduced motion, file errors and 320/360/390/430 CSS-pixel layouts. Optional: `CHROMIUM_EXECUTABLE` and `C1_QA_SCREENSHOTS`.
- A physical Telegram WebView smoke is still needed before any rollout. This PR is for review, not a deployment.
