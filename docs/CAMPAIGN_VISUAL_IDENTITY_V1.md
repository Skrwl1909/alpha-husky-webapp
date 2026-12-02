# Campaign Visual Identity V1 — OP03
Frontend-only integration for the existing allowlisted C1.0 QA slice. The War Table and Cold Approach result use the compact mobile reference: one current scene, one primary action, a short four-beat route and quiet secondary controls. The shared War Table shell is unchanged.

## Asset and state map
All eight WebPs are byte-for-byte copies of the approved artwork. They live under `images/tactical_ops/presentation/campaign/op03/`. When an image fails, its background falls back to the scoped gradient without changing state or controls.

| Asset | Existing C1.0 surface |
|---|---|
| The Silent Route key art | Operation entry, loading/lock/error shell and the Dead Air comparison |
| Cold Approach | Brief, accepted attempt, pending or unconfirmed result |
| Cold Approach victory / defeat | Result only after an accepted `COLD_CLEAR` / `COLD_DEFEAT` receipt for the current run |
| Unverified Record | After confirmed Cold Approach clear; enabled acknowledgment only when available |
| Direct / Staged Approach | Two equally weighted read-only comparisons, after acknowledgment |
| Signed Report | Atmospheric thumbnail in a noninteractive locked row. No report text, outcome or new route. |

The existing progression capability is the only entry into rendering this card. Screens never infer access from assets or accept a plan. The QA slice still stops at two completed beats, with no XP, currency, loot or Signal Atlas grant. No changes to auth, store, host requests, worker, server contract, rollout flags, or production configuration.

## Verify
- `npm run build:tactical-ops`, then assert the production bundle and loader reproduce byte-for-byte.
- `node tools/verify_tactical_premium_integration.mjs` checks the display-only allowlist and runs the unchanged accepted C1.0 provenance chain.
- `npm run verify:tactical-ops:result-failure`, `npm run verify:tactical-ops:story-results`, and `node tools/verify_campaign_authority_client.mjs` cover terminal handling and prior campaign transport.
- `node tools/verify_campaign_c1_visual_browser.mjs` against the existing RC1 isolated C1 QA HTTP fixture at `127.0.0.1:18731`. Set `C1_WEB_ROOT` to this checkout and expose its static `/images/` directory. The fixture also needs `POST /test/defeat`: find the accepted run just as `/test/win` does, drive legal `skip` commands until terminal (at most 180), and return `{outcome,commands,round}` without settling. Optional: set `CHROMIUM_EXECUTABLE` and `C1_QA_SCREENSHOTS`. The runner uses synthetic QA accounts only and rejects a non-loopback target. It exercises the existing flow, the asset gates (including pending settlement, mismatched receipt, idempotent retry, defeat and victory), the locked report, widths 320/360/390/430, touch targets and image fallback.
- Physical Telegram/Android/iOS acceptance is a separate rollout gate. No merge or deployment as part of this PR.
