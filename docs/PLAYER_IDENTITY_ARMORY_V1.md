# Player Identity & Armory Premium V1

## Root cause and authority

The Loadout had a hard-coded `/images/Ah.png` fallback and accepted profile-avatar
or dashboard image URLs without distinguishing character art from identity badges.
On a Browser Guest there is no Telegram-only image composite, so a genuine profile
with a null active skin and legacy avatar showed the logo. Profile could also layer
the avatar above the hero; Tactical Ops could rebase a known local skin to a CDN
URL and prioritize a presentation hint above the confirmed portrayal.

The server profile's active skin now resolves presentation only. Explicit null
means Default and resets the stale display. The existing Default and Lunar Howl
catalogue IDs remain different; the approved art is already shared. Nothing in
this change grants, sets, reprices or unlocks a skin. A known alternate uses its
actual asset or a neutral fallback; social avatars are not armor/skin art.

## Existing materials

- `/assets/skins/lunarhowl_skin.webp` (Default art) and catalogue-confirmed assets
  such as `/assets/skins/frostborn_skin.webp`; no new character illustrations.
- Existing per-item icons and procedural slot glyphs; existing confirmed PET
  portrait candidates from `/webapp/pets/state`.
- CSS-only frosted-steel lighting, ribs and trim inspired by Command Network V3.
  No backdrop download, 3D rig, expansion of the asset catalogue or new dependency.

## Validation and limits

The browser regression serves the actual WebApp and follows its genuine guest
entry and equipment UI with isolated API fixtures. It does not change the public
game or fake a Telegram session. A recorded equipment response in that fixture
does not constitute a live economy test. No physical Telegram/WebView verdict.
See workflow logs for exact tested scenarios and results. Physical acceptance:
Guest and alternative skin, equipped companion, compare a weapon/fangs change,
confirm the stat readout updates once, then navigate back to inventory and Forge.

Only frontend presentation changed, including the compiled Tactical Ops browser
bundle. Worker contracts, game rules, item/skin ownership, persistence, currency,
and Hub code remain unchanged. No production deployment. Roll back by reverting
the frontend PR and redeploying the prior version; no data or VPS operations.

Single local 390 px sample, same fresh account and browser fixture: open-to-art
171 ms before, 84 ms after. Scoped stylesheet 31,667 B → 38,925 B for that run;
the displayed asset changes from an 8,719 B logo to the existing 193,872 B
hero WebP. Local timings are not a mobile-network benchmark. No additional
environment art is fetched, and the former Telegram composite request is not
needed by the Armory. The Core Gameplay V1 worker still rebuilds to
`f028197650a7a4c5422c7c18719ba6f5efffb8cbdf6dec4fde276a8b69c6fc5e`.
