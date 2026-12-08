# Reward Experience V1 · Earn. Improve. Return.

Frontend presentation on the merged Frost & Ember V1.2 baseline (`793bb214`).
No change to gear drops, rarity rules, reward amounts, Forge prices, combat, or saves.

- Field Ops and Campaign show only rewards present in the matching receipt. The
  Field Ops fallback renders validated legacy amounts, including actual Supply,
  without displaying zero tiles. Campaign first clear and replay use the same
  material tiles. Replay history keeps its recorded pending/converted disposition.
- Loot & Honors uses the same static equipment plate and SVG heraldry as
  Inventory. A confirmed gear ID opens the existing inspection when that gear
  is present in the freshly loaded Inventory. No client-side grant or direct equip.
- The one-shot lighting is queued only for a verified direct settlement response,
  not when restoring a result or reading history. Idempotent/replayed responses
  don't queue it. Lite uses one opacity change; reduced motion is static.
- Forge keeps the same preview, mutation, and response validation. Its result gives
  visual priority to the real item, confirmed level transition, and actual stat
  differences. The existing Field Test action returns the player to Tactical Ops.

## Verification

`node tools/verify_tactical_loot_honors.mjs` covers saved/unsaved/foreign and replayed
receipts, the six valid appearances with identical item art, inspected item ID,
negative stat deltas, missing art, touch sizing and Lite/reduced motion. The
six-tier equipment data is a visual fixture, not evidence of live drops.
Historical Field Ops, Campaign, Forge, Inventory and First Session checks remain
required. The C1.1 browser assertion checks the same authoritative Scrap amount
on its now-structured currency tile.

Physical Telegram acceptance: resume an operation, complete and save it, verify
its award amounts, reopen the result without a new reveal, and follow the Forge
handoff. Test a confirmed Rustfang upgrade and back navigation on a real phone.
