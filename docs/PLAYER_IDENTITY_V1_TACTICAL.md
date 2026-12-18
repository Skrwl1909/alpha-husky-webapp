# Player Identity V1 · Tactical coverage

Base: FE `5328957f`; Tactical Arena authority inspected at BE `9cf7421f`. The UI consumes the shared resolver without new endpoints or a separate asset registry. Combat sprites, server units, saved builds, ranking, results and legal commands remain unchanged.

| Surface | Source | Absent/old DTO |
|---|---|---|
| Tactical Ops command card, brief/squad/loadout, authenticated own live HUD | Session-guarded equipped skin; normal battle refresh already subscribes to `ah:profile-updated` | Neutral identity; if the shared host script is unavailable the existing static presentation is used |
| Field Ops reward backdrop | Existing full-body equipped appearance and approved active cosmetics | Existing full-body fallback |
| Tactical Ops replay HUD | Frozen unit portrait/sprite only; never substitute the current profile, equipment text or equipped companion | Existing local combat portrait |
| Tactical Arena current own roster, lineup, build and ranking | Session-guarded own equipped skin; independent of frozen stats | Older host retains existing roster display |
| Tactical Arena rival ranking, lineup and build | Optional validated public skin key; otherwise retain the existing server-supplied lineup art | Neutral emblem for portrait-only player rows |
| Tactical Arena Battle History | Optional snapshot `opponentSkinKey` only | Neutral emblem; never read from the live rematch descriptor |
| Tactical Arena replay battle | Existing frozen sprite/portrait assets and current replay policy | Unchanged stock replay |

The current Tactical Arena backend does not persist or project an equipped skin for remote competitors. The optional frontend fields don't make those avatars available today. A future bounded display-only backend contract needs a server-validated key at the appropriate snapshot boundary and must not retrofit old tapes using a player's present account. Self is already covered without it.

Targeted check: `CHROMIUM_EXECUTABLE=… node tools/verify_tactical_player_identity_browser.mjs`. It exercises real React brief/squad, Arena adapter and staging UI with read-only loopback fixtures at 320, 390 and 430px. Its keys for the rival and old/malformed rows are test inputs, not claims about production data. Authenticated Telegram S26: equip an owned skin with art, open Tactical Ops Squad + Loadout and Tactical Arena My Build/Ranking, confirm self matches equipped skin and older opponents/replays retain their snapshot/fallback; no battle required.
