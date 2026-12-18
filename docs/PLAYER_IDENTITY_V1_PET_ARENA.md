# Unified Player Identity V1: Pet Arena and social boundaries

Audited from frontend production baseline `5328957`. The visual projection uses the existing Arena router and never initiates a battle, calculates a rank or changes a settlement.

| Surface | Source | Result |
|---|---|---|
| Pet Arena leaderboard and Hall | Existing named ranked rows; optional additive server fields `ownerIdentity.skinKey` and `companion.species` | Player avatar beside the existing owner name. Authored companion art and canonical species label stand on each podium with available artwork. Existing medals, list order, selectors, interactive controls, and score are preserved. |
| Named leaderboard challenge preview | Existing `rankSelector`-authorized preview; server may include `ownerIdentity.skinKey` | Companion art remains the fighter preview; a separately labeled player avatar appears for available known owner art. No new request. |
| Anonymous discovery/preview, unranked practice, automatic defense, rematch | Existing pet snapshots and ranking/eligibility contract | Owner art is not inferred or exposed. Anonymous routes still ignore owner-lookalike fields; rematch uses existing fresh companion eligibility. |
| Pet Arena history, battle HUD and replay | Existing settled/frozen snapshots; no canonical player appearance in those records | Companion visuals remain as recorded. No retrieval of present-day skin, backfill or data migration. |
| Field Mailbox/defense reports | Existing owner-scoped report and sender metadata | No frozen source for a rival or sender avatar; identity presentation remains unchanged. Existing signed profile link can still open the public profile where supported. |
| Pack Comms | Existing author display name and source | No reliable author skin or safe join. No matching by name, Telegram identity inference or request per author. |

Old Arena backends that omit the fields retain podiums, existing names and the preview action. Missing or unknown skin/art does not display a different player's skin. Presenting an authentic portrait in a frozen battle or message would require an explicit, approved privacy-preserving capture contract at creation/settlement; ordinary browser rendering cannot recover it.

## Targeted browser checks (local, no Actions)

`node tools/check_identity_arena_browser.mjs` runs the real Arena module and shared resolver with intercepted API fixtures at 320/390/430. Tests cover named preview, valid and unknown skins, canonical companion art, old schema, anonymous payload contamination, unchanged historical replay, touch target width, no overflow, and no mutation endpoints. Use `IDENTITY_BASELINE=5328957 IDENTITY_SCREENSHOTS=<local-directory>` to save same-layout baseline/current captures with actual shipped podium/environment and candidate skin artwork. Compatibility with an authenticated deployed backend and physical S26 presentation are separate acceptance steps.
