# Frostbound Ring Premium Visual Experience V1

**Local RC only.** Base: approved Identity V1 FE
`4eebee4bbf58a2eb5908f45134c59f4236730fc7`. Identity remains a separate,
unchanged production release on HOLD. Frostbound is not its release candidate
and must not be published, merged or reconciled onto a new main before Identity
production verification, backend installation and physical S26 acceptance.
Then reconcile and retest Frostbound independently before asking for its GO.

## Surface audit and decisions

| Surface | Before | Now |
|---|---|---|
| Battle lobby | Generic floor banner, then a companion card below the matchmaking panel. | First read is the actual selected companion, equipped/class/level, then a prominent existing Find action. Queued/reconnecting and no-companion states retain their existing rules. |
| My Companion | Portrait thumbnail and combined resource line. | Canonical fighter leads the panel. Real resources, existing current and next passive effect, cost, availability and stats have separate visual weight. No new progression, balances or unlocks. |
| Leaderboard | Approved companion-led Hall and single-line personal record. | Keeps exact Identity podium art and owner badges, and separates real place, points and W/L in a compact responsive strip. Unknown or older rows remain plain/neutral. |
| Battle History | Text/cards with competing controls; draw could be hard to find. | An archive hierarchy with confirmed win/loss ink and matching small seals, neutral draw, separate defense summary and large replay/rematch buttons. Respect the stored battle; no enrichment from current avatars. |
| Opponent preview | Small pet card competing with confirmation. | Larger canonical silhouette, independent owner badge only if already authorized for that named preview, explicit mode and Start action. Anonymous result never shows owner art. |
| Battle/replay and result | Existing high-res scene and actual replay, but low emphasis on the settled outcome. | Preserved floor, positions, sprites, animations, HP, damage cues and sequence. Polished framing and outcome card; a confirmed victory/defeat gets its matching seal. Draw and unrecognized verdict get no seal. Rewards, rank, Mastery and post-battle actions still come from the receipt. |

The kit is graphic source art, not a game UI. Reused **13** exact
runtime WebPs. The cropped kit battle/Hall sceneries are too small to replace
the sharper established versions. The animated FX, image buttons, decorative
raster frames, review ranks and skill examples offer no verified gameplay
benefit. The tiny resource/seal images always accompany actual text. No
new assets are needed for this bounded RC; a future full-frame landscape or
new companion motion needs higher-resolution original or authorized animation
assets, not enlarging these crops. See the exact usage/pin manifest.

## Measured local evidence (not physical-device results)

- Matching fixtures on 320 / 390 / 430 CSS px using the real Arena renderer;
  screenshot pairs across the seven views above (including replay and result
  separately). No horizontal overflow; tab targets at least 44 px, full
  Leaderboard label fits without an orphan.
- Chromium cold Battle lobby image bytes: **352,194 → 159,042** at all three
  widths (−193,152 B / −54.8%). The original 293,962 B duel floor now downloads
  only when the actual replay opens, where it stands unchanged.
- First lobby displays 100,810 B of new kit assets. The complete visited
  journey loads **132,414 B** more image data than the identical baseline
  journey once the original floor is needed too. All 13 new files together
  are ~1.18 MiB estimated RGBA pixels if all simultaneously decoded; this is
  not a device heap measurement.
- One Arena stylesheet, no new runtime dependency, API call or ambient animation.
  Raw CSS +10,694 B / raw Arena JS +2,309 B; gzip -n delta **+3,076 B combined**.
- Local fixture click-to-visible lobby: 100–125 ms baseline, 96–112 ms candidate
  in the measured runs. Sample count and clock do not support a device speed
  claim. No production traffic, APK deployment or real paid duel in QA.
- Targeted browser checks pass: six paired layout/draw/replay paths; nine match
  stage/receipt checks (Standard, Lite, Reduced Motion, won/lost/draw/practice);
  find/ranked/native preview, legacy backend fallback, mailbox read/opt-in and
  mobile replay motion. Exact before/after confirmed reward text and replay
  requests unchanged in the matched fixture; zero mutating requests from
  navigate/preview/replay. The Lite test still requests no motion atlases.

## Release + owner acceptance

1. Finish the prior Identity V1 release **first**: exact FE published and
   verified on Vercel, additive backend independently deployed/verified and
   authenticated S26 acceptance. Verify both release/rollback anchors again.
2. Only then, reconcile **this visual delta** on updated main. Re-run all local
   checks and take 320/390/430 captures. Decide separate Frostbound GO
   explicitly. No database migration or backend action for Frostbound.
3. On S26 Telegram Mini App: check Battle/Companion in normal and Lite, one
   named and one anonymous preview without starting a battle, Hall
   with real rank, and existing win/loss/draw replays. Compare HP/result,
   archive controls, payouts and no false identity. Do not start a paid duel
   merely to test rendering.
4. Rollback after an authorized future visual deployment: restore the exact
   **Identity-accepted frontend** deployment only. Keep its backend package,
   auth, ranks, history, user preferences, and economy unchanged.

Run locally:
```bash
node tools/verify_frostbound_ring_premium_assets.mjs
CHROMIUM_EXECUTABLE=/path/to/chromium FROSTBOUND_CAPTURE=/tmp/frostbound node tools/verify_frostbound_ring_premium_browser.mjs
```
