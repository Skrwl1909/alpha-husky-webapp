# Signal Atlas V3 — visual & interaction polish

Baseline: merged PR #338, `3b67b44783456bcf64937bbb988ec874a0035283`.
Candidate: `v3.7.1-signal-atlas-visual-polish`.

## Scope

- Keep every existing talent, prerequisite, cost, discipline, variant, hero, endpoint, canonical combat rule and server-owned purchase/refund contract.
- Keep the approved V3 chamber, node frames, capstone crests, portraits and action art. Darken the chamber behind an independent scrollable graph; improve rank/state/route hierarchy.
- Fit compact graphs to the viewport by default. Native touch panning, mouse drag, explicit zoom/reset, core and capstone navigation.
- Reserve Telegram/native safe areas using the established host variables. On phones, use a collapsible inspector; details scroll independently while the action stays at its foot.
- Move refresh/reset/mastery into Build options. Show current recorded talents and capstone targets; requirements link back to their corresponding nodes.
- Show acquisition feedback only after the store reports the server-confirmed owned state; honor reduced motion.
- Preserve the legacy Atlas fallback and all historical verification inputs.

## Verification

The existing specialization browser test now exercises the revised UI at 320, 360, 390, 430, 768 and 1280 CSS pixels, all three heroes, real local backend purchase/reload/one-time refund flows, capstone navigation, selected paths, zoom, a short simulated native-safe-area viewport and an interrupted purchase without optimistic acquisition.

The existing 24 controlled engine-effect comparisons remain unchanged. Runtime generation uses the canonical build and updated cache key. New exact provenance extension verifies the protected merged baseline and re-executes its historical gates. This is a frontend-only candidate, not a deployment or real-device production acceptance.
