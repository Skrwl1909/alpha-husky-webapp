# Unified Player Identity V1 — local review

**Scope:** review branch, not a production release. Frontend base
`5328957fde633fbf224a05640a256143376e9108` (#470). Separate optional named Pet
Arena projection reviewed against backend `9cf7421f5fca4e41ea3362dbcda5815ebf4d80dc`.
No Actions, push, release, VPS access, migration, account writes or APK build.

## Diagnosis and new contracts

| Existing source | What it can prove |
|---|---|
| Signed Dashboard profile and `/webapp/skins` | The current equipped key, or explicit null for Default. Never derive it from nickname or team. |
| Public Field Record and Faction HQ member projection | Already-authorized current key/known approved URL. If no authoritative visual can be matched, keep the existing neutral presentation. |
| Previous frontend `AHPlayerAppearance` | Full-body appearance, not a dedicated avatar. Several surfaces cropped it in CSS; Hub's square did not follow equipment at all. |
| Legacy backend `avatars.py` | Legacy item/bonus behavior, not the new appearance source. Removing or changing it would affect player stats; left intact. |
| Tactical Arena and Pet Arena persisted records | Frozen battle data, not necessarily equipped owner cosmetics. Do not read current profiles to fill past identity. |
| Pet Arena named ranking / leader selector | Existing public owner names and fresh authorized account snapshots. Undefined for anonymous rivals. |

`js/player_appearance.js` now exposes the presentation resolver
`AHPlayerIdentity` and reusable safe markup/mount. `player_identity_art.js`
is the only compact artwork registry. React Tactical surfaces bridge to
the same resolver; no screen-specific skin mirrors or individual avatar API
fan-out. Existing Armory/Character full-body APIs, combat atlases and worker
remain separate. Web share export preserves its full-body composition and
requires server-confirmed art before enabling share.

Explicit `null` means Default. Missing and unknown values do not mean Default.
Alias matching uses canonical keys and explicitly pinned URLs only. Legacy
avatar art is fallback-only, on allowed local paths or the established
first-party Cloudinary namespace; it cannot overwrite an equipped skin.
No arbitrary profile-provided remote-host fetch, video loading for a portrait,
or different-skin substitution on network failure. Session isolation prevents
reusing the prior account's portrait. Skin equip uses existing auth/write and
refreshes the authoritative profile even if a pre-equip read was already active.
The UI exposes composition/frame hooks without assigning awards or enabling
a prestige feature.

## Surface coverage

| Presentation | Candidate / current data limit |
|---|---|
| Command Hub V4 | Live equipped square; retains cinematic branded header and existing routes/appearance around it. |
| Public/self Field Record | Dedicated bust, existing frame and recognition; on-screen self portrait refreshes from the signed profile. |
| Character / Armory / Skin selector | Accepted same-skin full-body preview and overlays unchanged; existing equip flow feeds the resolver. |
| Web share cards | Same authoritative full-body identity and accepted card art. Telegram bot server renderer remains independent; its older selector is not changed. |
| Faction HQ / Pack member preview | Current authoritative compact square next to the existing frame/name; unknown retains the existing initials. |
| Tactical Ops Campaign, Special Ops, Field Ops | Shared commander small portrait in existing squad/loadout and active HUD; result retains approved full-body framing. Canonical teammate/NPC roles and token art remain unchanged. Replay HUD does not inject current cosmetic or kit details. |
| Tactical Arena | Shared own square in build/staging and ranking. All current human rivals are deliberately aliased by the backend: neutral commander, no cosmetic payload trust. Training retains its known assets, and old replays use their frozen art, never the viewer appearance. |
| Pet Arena named Hall / ranked preview | Separate owner square and equipped companion art; companion artwork stays canonical. Optional backend patch enables these visuals for currently named public rivals, without modifying rank/eligibility. Older server safely continues the previous Hall and previews. |
| Pet Arena anonymous discovery / live duel / history and replay | No added owner identity. Approved companion artwork, combat motion and frozen historic data preserved. |
| Field Mailbox / Pack Comms | Existing names/reports/navigation preserved. Their persisted rows do not carry frozen or authorized owner skin. Profile link, when already available, opens a **current** profile; no retroactive portraits, identity inference or Telegram lookup. |
| Historical Siege/Blood Moon, receipt/chapter/signal art | Keep captured presentation or canonical NPC/static art, not the live player resolver. Expanding the catalog does not change stored appearances. |

The remaining limits are missing historical data or deliberate privacy, not
missing character art. An explicitly named, consented future mode could add
its own display-only key with an independently reviewed privacy policy. Existing
Tactical aliases, Telegram authors and anonymous players must not be linked to
public skin/handle data from another surface. Historical records without
identity data cannot honestly be backfilled. Server-only legacy share art
requires a separate compatible renderer change if desired.

## Assets, sizing and rollout

- See [art coverage and pipeline](PLAYER_IDENTITY_V1_ART.md) and
  [pinned input/output manifest](PLAYER_IDENTITY_V1_ASSET_PROVENANCE.json).
  All 18 equip-capable entries in the observed server default catalogue
  have presentation coverage across 17 pairs. Preview-only ColdNCursed is
  intentionally excluded; no art approval required to ship those derivatives.
- The compact registry has no imports, preloads, timers or runtime fetch.
  A square decodes to at most 64 KiB RGBA, a bust at most 320 KiB.
  The browser loads the variant in view; repetition shares normal cache.
  The local fixture measured one square and one bust on the Hub-to-Profile
  path, not all 34 asset files. Ranked list images are lazy; only first three
  podium entries can show companion art.
- Independent rollout if later authorized: publish frontend first and smoke
  old-backend compatibility; then authorize/use only the additive named
  projection if desired. Either side can roll back independently to its
  verified baseline. Do not add rank or gameplay logic to handle art.
- No new platform dependency. The same HTML/JS/WebP path applies to Telegram and
  WebApp; Android physical runtime was not rebuilt or measured. Actual
  production authentication and physical/S26 performance remain unverified.

## S26 acceptance (after separately authorized release)

1. In Telegram, start on an authenticated account. Compare Hub, Field Record
   and War Table squad. Equip an **already-owned** visibly distinct skin,
   return to the Hub and reopen Tactical Arena build; verify the square/bust
   change without separate avatar selection. Re-equip Default at the end.
2. In Pet Arena Hall select a named rival: companion art stays on the podium,
   owner square remains separate, and preview never starts a duel. Anonymous
   discovery must not show the owner's avatar even when the companion matches.
3. Open an existing replay and a Mailbox defense report (no new fight).
   Historic identities, companion visuals and read/rematch behavior stay as
   before. Quick-check dark contrast and no clipping in Auto-Lite/Reduced
   Motion. Check a Web share preview does not mislabel a missing skin.
