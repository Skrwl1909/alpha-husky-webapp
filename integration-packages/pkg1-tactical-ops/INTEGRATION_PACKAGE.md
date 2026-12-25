# Package 1: Tactical Ops — Combat Experience Evolution

Independently integrable production candidate for Rook. Not merged, not deployed, and not opened as a pull request.

## Baseline and branch

| Item | Value |
| --- | --- |
| Exact commit baseline | `7efbfccd56a12104387335b81d3e375bc6eb1bbc` |
| Baseline subject | Tactical Ops Core Evolution — exact cumulative RC 753e61a |
| Branch | `cursor/pkg1-tactical-ops-gsap-ca38` |
| Production bundle | `js/tactical_ops.js` |
| Cache key | `tops-3.9.54-...-framework-v3-roster1-combat-fx-v2` |

Mastery V3 (`RC 753e61a`), authoritative combat rules, intent scheduler/contract, settlement contracts, and Alpha Husky visual identity are unchanged. This package adds presentation only.

## Activation and kill switch

Default is **OFF**. Production markup and combat timing stay on the current CSS path until Rook activates the flag.

```js
// Activate
window.__AH_TACTICAL_FX_V2__ = true;
window.__AH_TACTICAL_FX_V2_API__?.enable();

// Instant rollback / kill switch
window.__AH_TACTICAL_FX_V2__ = false;
window.__AH_TACTICAL_FX_V2_API__?.disable();
```

`prefers-reduced-motion: reduce` keeps the flag readable (`data-tactical-fx-v2="reduced"`) and does not run GSAP timelines. `ah-perf-lite`, save-data, and forced-colors fall back to the CSS path.

## Dependencies

| Package | Version | License |
| --- | --- | --- |
| `gsap` | `3.15.1` (exact) | Standard no-charge license: https://gsap.com/standard-license |

No other runtime dependencies were added. GSAP is bundled into the IIFE; there is no separate vendor file to host.

## Assets

Zero new required image, audio, or font assets. Existing Alpha Husky battlefield art, unit sprites, threat tiles, and combat atlases are reused.

## Bundle size delta

Measured from `js/tactical_ops.js` against `7efbfccd56a12104387335b81d3e375bc6eb1bbc`. Gzip uses level 9.

| | Raw | Gzip |
| --- | ---: | ---: |
| Baseline | 1,706,749 B (1666.75 KB) | 454,930 B (444.27 KB) |
| Candidate | 1,789,459 B (1747.52 KB) | 485,164 B (473.79 KB) |
| Delta | +82,710 B (**+80.77 KB**) | +30,234 B (**+29.53 KB**) |

The size increase is present even while the flag is off, because GSAP is inside the production IIFE. Runtime animation cost is gated by the flag.

## Changed and added files

Modified:

- `package.json`
- `package-lock.json`
- `tactical-ops-src/host/production-entry.ts`
- `tactical-ops-src/styles.ts`
- `tactical-ops-src/ui/Battle.tsx`
- `tactical-ops-src/version.ts`
- `tools/final_rc_css_profile.mjs`
- `js/tactical_ops.js`
- `js/boot_loaders.js`

Added:

- `tactical-ops-src/ui/combatFxV2/flag.ts`
- `tactical-ops-src/ui/combatFxV2/runtime.ts`
- `tactical-ops-src/ui/combatFxV2/useTacticalFxV2.ts`
- `tactical-ops-src/ui/combatFxV2/InitiativeStrip.tsx`
- `tactical-ops-src/ui/combatFxV2/tacticalFxV2.css`
- `tools/fixtures/pkg1-field-ops-fx.tsx`
- `tools/verify_pkg1_tactical_fx_v2.mjs`
- `tools/verify_pkg1_tactical_fx_v2_browser.mjs`
- `integration-packages/pkg1-tactical-ops/INTEGRATION_PACKAGE.md`

## Player-facing presentation

When the flag is on, all six Field Operations share the same BattleScreen path:

1. `field-relay-recovery`
2. `field-relay-hold`
3. `field-squad-survival`
4. `field-relay-intercept`
5. `field-isolated-hold`
6. `field-rearguard`

Improvements:

- Initiative strip and active-turn focus cue, driven by the engine `queue` / `activeId`
- Threat telegraph pulse on accepted `intentScheduler` tiles, tethers, and sources
- Attacker lunge, target recoil, brief hit-stop, and field impact shake
- Floating damage / heal / guard / status callouts and skill impact readability

Hitboxes, legal cells, AI, damage, and settlement are untouched. Visual motion is applied to inner sprites and overlays only.

## Verification

```bash
npm install
npm run build:tactical-ops
npm run verify:pkg1:fx-v2
npm run verify:pkg1:fx-v2:browser
node tools/verify_tactical_ops_vnext_contract.mjs
node tools/verify_tactical_ops_vnext_scheduler.mjs
node tools/verify_tactical_combat_fx.mjs
node tools/verify_tactical_combat_fx_readability.mjs
node tools/verify_tactical_combat_fx_identity.mjs
node tools/simulate_tactical_s2_full_combat.mjs
```

Browser coverage: real BattleScreen + engine fixture, viewports 320×568, 390×844, 430×932, all six Field Operations, GSAP timelines firing on confirmed casts, reduced-motion, kill switch, no horizontal overflow, dock targets ≥44px, 60 FPS median in headless Chromium.

Manual Rook check after apply:

1. Confirm flag unset/`false`: Field Op battle looks and plays as current production.
2. Set `window.__AH_TACTICAL_FX_V2__ = true` and reload or call `enable()`.
3. Enter each of the six Field Operations.
4. Confirm initiative strip, active-unit cue, announced threat tiles, attack lunge, hit numbers.
5. Enable OS reduced motion and confirm GSAP timelines do not fire.
6. Call `disable()` and confirm the strip and GSAP mode disappear without a code rollback.

## Rollback

Independent 1-step paths:

1. **Kill switch only:** `window.__AH_TACTICAL_FX_V2_API__.disable()` or set the flag `false`. No redeploy required if the candidate bundle is already loaded.
2. **Git revert:** `git revert <pkg1-commit>`
3. **Patch reverse:** `git apply -R integration-packages/pkg1-tactical-ops/pkg1_tactical_ops_gsap.patch`  
   or `git apply -R /opt/cursor/artifacts/pkg1_tactical_ops_gsap.patch`

Then rebuild only if the reverted tree is what Rook intends to ship: `npm run build:tactical-ops`.

## Caveats

- Flag default OFF is intentional so Rook can activate or roll back without a second code change.
- `package.json` still lists several historical `verify:tactical-ops:*` scripts whose files are absent on this baseline; those missing files are not introduced by this package.
- `tools/verify_tactical_battlefield_p5_browser.mjs` still expects obsolete miss copy (`No legal target here. Cancel aiming to reposition`). The live BattleScreen copy on this baseline is `No legal targets. Cancel aiming to choose another action.` That mismatch exists on `7efbfccd` and is unrelated to FX V2.
- Headless Chromium FPS is a lab measurement, not a physical-device certification.
