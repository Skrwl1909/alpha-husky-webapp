# Living Network Hub V3

Base: frontend main at `812df80da0465c521dc2d1bb43f4ffe07e685ac6` (Pet Arena V1).

## What changes

- Existing Hub only: Current Signal, Deploy (Tactical Ops, MoonLab, Pet Arena), All Systems, Strengthen (Pets, Forge, Inventory) and a persistent five-button footer. Nothing here synthesizes a saved attempt; the signal still comes from StoryDelivery and its existing refresh.
- The All Systems card houses the original V2 Core art and metal ring. The ring rotates; a counter-orbit and traced connections pulse without changing layout. Perf-lite keeps a single rotating layer; reduced motion freezes the whole Core. The six-card V3 grid stays intact.
- All Systems is the existing drawer, with Combat, Progression, World & Intel, Pack, Identity and Services. The Pack button scrolls to the actual social entries. Campaign opens the existing Campaign module; Tactical Ops opens the War Table (including its separate Campaign). Discovery, Signal Intelligence, Reward Guide and deep-link controls remain available.
- Pet Arena opens through HomeNav and the existing lazy module. Unsupported HTTP routes show retry and the existing read-only replay; a failed state load does not keep stale spend/equip/queue controls on screen. Closing via header, Escape, Telegram Back or the explicit button restores the entry surface when one was supplied.
- Uses only three added WebPs from the supplied pack: Tactical Ops (1200×480, 92,018 B), MoonLab (960×384, 68,242 B), Pet Arena (960×384, 76,658 B). Total 236,918 B. Existing Hub art, glyphs and Arena assets are reused; no third-party resources or packages were added. Only the first deploy banner has high fetch priority.
- No backend, VPS, flag, combat, reward, progression or Tactical Ops worker changes.

## Verify

```sh
npm ci
npx playwright install chromium
sha256sum --strict -c docs/LIVING_NETWORK_HUB_V3_ART.sha256
HUB_SCREENSHOTS=artifacts/hub node tools/verify_living_network_hub_v3_browser.mjs --baseline
HUB_SCREENSHOTS=artifacts/hub node tools/verify_living_network_hub_v3_browser.mjs
node tools/verify_pet_arena_browser.mjs
node tools/verify_pet_arena_war_table_browser.mjs
node tools/verify_reward_guide_browser.mjs
node tools/verify_first_session_hub_pets_v1.mjs
node tools/verify_first_session_atlas_map_browser.mjs
```

The screenshots use the same confirmed-state display fixture in both versions, with the real Hub markup, styles and navigation modules. Browser tests include 320/360/390/430 px, desktop, safe-inset fixture, first/returning signal display, the directory, all three Deploy images actually fetching and decoding (not just image URLs in HTML), Core rotation/pulse and reduced motion, Telegram Back callback emulation, and plain-text 404 → retry → replay/recovery. The production Arena service remains out of scope. A Chromium run does not constitute physical Telegram QA.

## Accept and undo

On a phone in the existing Mini App, open the Hub, scroll to Strengthen, use Pack → Pack Comms, and check one Guided Navigation target through All Systems. Open Pet Arena from Hub, Pets and War Table passives; Back should return to the respective screen. With the service down, retry and Watch last duel must still be visible and no purchase should be presented. For front-end rollback, revert this PR and redeploy the previous known-good frontend; no DB, flags, backend restart or worker rollback is required.
