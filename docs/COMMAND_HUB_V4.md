# Command Hub V4
Base: `b08231c9b466bb4c5e399ed08e10e73d9da573b1` (FE #466). This is a frontend-only candidate. It does not activate the backend's P0.2 policy or Lunar Shadow.

## Player experience
The header gives direct Field Mailbox and Quest Board access; the notification shortcut is shown only when the existing preference contract is available. The profile displays the existing profile name and canonical stats XP, not derived levels. The phase comes from the existing Lunar World live state, not the preview phase or a client calendar. The top objective uses StoryDelivery's existing picks and click-time safeguards. In its optional activity list, only the existing first choice is emphasized; alternatives remain available on demand. Missing/failed data falls back without fake objectives, stats, refunds or payout previews. Story-specific rewards appear only when already supplied by the existing presentation.

The activity strip collapses when there's no confirmed defense, presence or daily task to show. The Arena card only displays a rank from a signed response's own entry; otherwise it is clearly a general entry point. Tactical Ops displays a confirmed resume/chapter context when available, then opens the existing War Table. No battle is started by a Hub route. Ranked and Tactical Arena remain distinctly labeled. Pack jumps to actual build management; existing standalone destinations, drawer, guided navigation, and Telegram links stay intact. Lucky Wheel uses the map's existing Recovery Terminal route with the original access checks.

## Assets
No new generated artwork. All V4 WebPs derive from production art:
- Howler insignia: canonical `assets/skins/lunarhowl_skin.webp`, cropped for a compact header.
- Command vista: cropped and resized `assets/images/hub_v2/ahn_master_world.webp`.
- Rival card: existing `hub_v3/pet-arena-banner.webp` plus the existing Husky Alpha and Icy Wolf Alpha companion art from `images/pet_progression/v1`. Decorative, not a matchup, equipped-pet depiction or advertisement for an actual active opponent.
- Pack and map thumbnails reuse their matching Hub V2 images at smaller dimensions. Tactical Ops and MoonLab reuse V3. Signal uses the existing V2 backdrop. No functional information is baked into the art.
- No essential asset is missing. The approved concept's bespoke per-activity cinematic paintings were not required; only approved existing assets are used.

## Reproduce
Run `HUB_SCREENSHOTS=/tmp/hub-before node tools/verify_command_hub_v4_browser.mjs --baseline` and `HUB_SCREENSHOTS=/tmp/hub-after node tools/verify_command_hub_v4_browser.mjs` from a checkout with Playwright Chromium. The harness uses actual Hub markup/CSS, HubPremium, HomeNav, Arena and MyPets with explicit contract/route fixtures. Production authenticated account and Telegram WebView performance are not implied.

Manual owner check in Preview: open Hub at phone width; check first objective, labeled Pet Arena/Tactical Arena, Mailbox, Pack jump, All Systems, then Back. On Telegram S26, check the same account's rank, real unread defense report and persistent read, without starting a battle as part of review. A Preview without the signed account can review visuals and public layout but cannot replace Telegram acceptance. Keep production unchanged until approval. Rollback, if later released: revert this frontend PR or redeploy its previous verified frontend deployment; no other services, flags, database or backend restart involved.
