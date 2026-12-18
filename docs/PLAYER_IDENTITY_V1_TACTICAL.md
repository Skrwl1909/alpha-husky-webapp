# Player Identity V1 · Tactical coverage

Base: FE `5328957f`; Tactical Arena authority inspected at BE `9cf7421f`. The UI consumes the shared resolver without new endpoints or a separate asset registry. Combat sprites, server units, saved builds, ranking, results and legal commands remain unchanged.

| Surface | Source | Absent/old DTO |
|---|---|---|
| Tactical Ops command card, brief/squad/loadout, authenticated own live HUD | Session-guarded equipped skin; normal battle refresh already subscribes to `ah:profile-updated` | Neutral identity; if the shared host script is unavailable the existing static presentation is used |
| Field Ops reward backdrop | Existing full-body equipped appearance and approved active cosmetics | Existing full-body fallback |
| Tactical Ops replay HUD | Frozen unit portrait/sprite only; never substitute the current profile, equipment text or equipped companion | Existing local combat portrait |
| Tactical Arena current own roster, lineup, build and ranking | Session-guarded own equipped skin; independent of frozen stats | Older host retains existing roster display |
| Tactical Arena rival ranking, lineup and build | Existing public build alias only; the human commander uses a neutral emblem while known NPC units retain their artwork | Extra skin and avatar fields are ignored; no fallback to a specific skin for an aliased human |
| Tactical Arena Battle History | Existing public alias and receipt | Neutral emblem; never read cosmetic fields from the live rematch descriptor or infer a historical skin |
| Tactical Arena replay battle | Existing frozen sprite/portrait assets and current replay policy | Unchanged stock replay |

The current Tactical Arena backend deliberately aliases human opponents as `Player build …` or `Player squad`, without player names or cosmetic fields. The client respects that boundary. Exposing an equipped skin on these aliased rows could identify the player and requires a separately approved product and privacy decision, not just an additive field. Self is covered from the current authenticated Dashboard without a new endpoint.

Targeted check: `CHROMIUM_EXECUTABLE=… node tools/verify_tactical_player_identity_browser.mjs`. It exercises real React brief/squad, Arena adapter and staging UI with read-only loopback fixtures at 320, 390 and 430px. The default injects unexpected rival art fields and verifies the client ignores them. With `IDENTITY_QA_TACTICAL_CAPTURE=…` it also serves responses from the exact BE #51 local HTTP handler, SQLite service and SHA-pinned worker; auth and account inputs are isolated fixtures. This mode confirms a historical replay still shows worker-supplied sprite art. Authenticated Telegram S26: equip an owned skin with art, open Tactical Ops Squad + Loadout and Tactical Arena My Build/Ranking, confirm self matches equipped skin and older opponents/replays retain their snapshot/fallback; no battle required.
