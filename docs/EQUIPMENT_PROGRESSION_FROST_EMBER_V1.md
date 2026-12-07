# Equipment & Progression Experience V1 — Frost & Ember

**Scope:** Inventory, its existing item inspector, and Forge. Armory uses shared
rarity and the existing slot glyphs for empty slots only. The Armory hero,
profile, active pet, Hub, Tactical Ops bundle, backend, items and mechanics are
not modified.

## Presentation and authority

- Keep header, resources and category filters in normal layout flow, separate
  texture and material from the item art, and reserve a separate line for level,
  quantity and state. Existing inventory operations and owner controls remain.
- A grouped inventory row contains spare copies. An equipped item with the same
  catalogue key does not turn those copies into the equipped instance. Inspecting
  from Armory still identifies the actual equipped source.
- Inventory, item details, Armory and Forge use the same six rarity keys and
  palette. An unrecognized value stays neutral, rather than being relabeled as a
  real tier. The item DTO still supplies name, art, tier and stats. There is no
  inference from names like Eclipse or Astral Voidfang and no invented gear score.
- Forge retains its existing upgrade/craft, one-shot server-confirmed result,
  resource checks and Field Test route. The result uses a single short ember
  reveal. The device performance mode uses only the short item accent; reduced
  motion shows a static receipt. There is
  no successful animation on pending/rejected actions or a later reload.

## Assets and dependencies

Existing item icons (including Rustfang Fangs/Ring), Inventory's existing
industrial imagery and the existing `/images/map/building/vault_forge.webp`.
The shared rarity treatment and Forge light use native CSS. No artwork packs,
external code, bundles, libraries or dependencies were added. Inventory no
longer makes the 695,387-byte background a global preload. That file remains
unchanged and is requested when Inventory is present.

## Verification

Run the existing Playwright suite and `node tools/verify_frost_ember_browser.mjs`
for the same frontend routes driving an isolated API fixture; reference
`tools/verify_frost_ember_rarity.mjs` covers all six rarity keys. Compare the
same fresh/developed fixture on the released and candidate frontend, mobile,
landscape and desktop. A physical Telegram session and a fresh production
acquisition/mutation are separate from this scripted proof; no live resources
are spent. The production item registry is not modified or inferred from
frontend fixtures.

The 390 px Chromium fixture logs elapsed time and matching Inventory resource
bytes. Timings are useful for repeated comparisons on the same setup only,
not a claim about frame rates or mobile-network performance.

Frontend rollback is a revert of this PR followed by the standard frontend
deployment. No VPS or saved-data action is required.
