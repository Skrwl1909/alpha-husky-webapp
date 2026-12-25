# Package 2: Pet Arena — Duel Experience Evolution

Independently integrable frontend candidate for Rook. This package does **not** merge, deploy, or change backend settlement, economy, or daily caps.

## Baselines

| Side | Repository | Commit |
| --- | --- | --- |
| Frontend LIVE | Alpha Husky WebApp | `7efbfccd56a12104387335b81d3e375bc6eb1bbc` |
| Backend LIVE | `Skrwl1909/alpha-husky-backend` | `d6249e39283ad6385f0da5f824e76f9d7ab58695` |

Authoritative backend files inspected first:

- attached `webapp_pet_arena.py`, `webapp_pet_arena_async.py`, `pet_arena_async_v1.py`, `pet_arena_passives.py`
- attached `arena.py` was truncated in the upload (162 lines). Combat step/`arenaEffects` mapping was confirmed from the same backend commit’s full `arena.py` and `combat.py`.

## Activation and kill switch

Default is **OFF**. Production Pet Arena stays on the current LIVE presentation until Rook enables the flag.

Enable any one of:

- `window.AH_PET_ARENA_DUEL_EVOLUTION = true`
- `localStorage["ah.petArena.duelEvolution"] = "1"`
- query `?pkg2=1` or `?ahPkg2=1`

Kill switch, checked first:

- `window.AH_PET_ARENA_DUEL_EVOLUTION = false`
- query `?pkg2=0` or `?ahPkg2=0`

When the flag is off, `js/arena_duel_evolution.js`, Package 2 CSS, and GSAP are not loaded.

## What changed

When enabled, Package 2 stays inside the existing `#petArenaModal` production interface and adds:

1. Rival preview stats breakdown from the Async preview snapshot.
2. Passive explanations on My Companion, using live `passives[]` cards.
3. Replay why-cards mapped to recorded `effects` / `arenaEffects` keys.
4. Replay presentation with DOM + Canvas 2D + vendored GSAP 3.12.5, CSS fallback, and `prefers-reduced-motion` support.

This is Canvas 2D, not PixiJS or Phaser.

## Backend contract mapping

Only fields that exist on the live contracts are read. Optional fields are omitted when absent.

### Live Pet Arena — `webapp_pet_arena.py`

| Endpoint / object | Fields consumed | Fallback if absent |
| --- | --- | --- |
| `POST /webapp/pet-arena/state` | `pets[]`, `selectedPetId`, `equippedPetId`, `passives[]`, `resources`, `queue`, `available`, `freeLeft`, `rank`, `lastBattle` | Existing Arena already requires `pets` and `passives` arrays |
| `pets[]` from `_forms` | `id`, `name`, `species`, `archetype`, `archetypeLabel`, `specialization`, `level`, `tacticalRole`, `pet_key`, `icon`, `stats`, optional `spriteSheetUrl` / `sprite` / `resolvedPetKey` | Stats grid omitted if no safe integers |
| `pets[].stats` | long keys `strength`, `agility`, `defense`, `intelligence`, `vitality`, `luck` (`effective_stats`) | short keys `str/agi/def/vit/int/luk` accepted only as a display fallback |
| `passives[]` from `_passive_cards` | `key`, `name`, `level`, `maxLevel`, `currentEffect`, `nextEffect`, `cost`, `canUpgrade`, optional `upgradeNote` | Help card uses the catalog why-text if `currentEffect` is missing |
| `queue` | existing live queue projection; `opponent` is always `null` | No live rival preview is invented |
| `lastBattle` / `replay_payload` | `id`, `mode`, `outcome`, `reason`, `wager`, `player`, `opponent`, `events[]`, `rewards`, optional `rankChange` | Existing replay guard: missing `player`/`opponent`/`events` is rejected |
| replay side `_side` | `name`, `species`, `pet_key`, `archetype`, `level`, `hpMax`, `icon`, optional sprite fields | Name falls back to “Your companion” / “Opponent” |
| replay `events[]` | `round`, `actor`, `playerHp`, `opponentHp`, `damage`, `critical`, `dodge`, `effects[]` | Empty effects show the recorded hit/dodge only |
| replay `effects[]` | `key`, `side`, optional `amount` | Amount omitted when the backend omitted it |

Live replay effect keys produced by `replay_payload` + `combat.sim_battle`:

- `phantom_step`, `void_howl`, `blood_rage`, `iron_fur`
- `backstab`, `savage_execute`, `venom_fang`, `glitch_burst`, `soul_drain`
- `poison_tick` synthesized from `dotSelf`

`pet_arena_passives.py` is the purchase journal (`upgrade_arena_passive`). It does not emit replay events. Replay IDs come from `ARENA_PASSIVES` / `combat.py` `arenaEffects`.

### Async companion challenges — `webapp_pet_arena_async.py` + `pet_arena_async_v1.py`

| Endpoint / object | Fields consumed | Fallback if absent |
| --- | --- | --- |
| `async/defense` automatic | `mode: "automatic"`, `defense.species/archetype/level/stats` or `defense: null` | Existing probe treats a missing/invalid defense as unavailable |
| `async/discover` card | `rival`, `revision`, `expiresAt`, `species`, `archetype`, `level`, `stats` | Card rejected unless `offlineCard()` already accepts it |
| `async/preview` | discover card fields + `attackerRevision`; optional `ranked`, optional `ownerIdentity` | Ranked/owner blocks stay on the existing Arena path |
| preview `stats` | `strength`, `agility`, `defense`, `intelligence`, `vitality`, `luck` as safe integers | “Rival stats unavailable.” |
| `async/start` / `replay` | `battle`, `role`, `unranked`, `result.winner`, `result.reason`, `result.steps[]`, `result.combatants.attacker/defender` | Existing `adaptOfflineReplay()` rejects incomplete receipts |
| combatant | `species`, `archetype`, `level`, `maxHp` | Replay rejected |
| step | `who`, `dmg`, `dodged`, `crit`, `playerHp`, `enemyHp`, `playerHpMax`, `enemyHpMax`, optional `arenaEffects`, `dotSelf`, `poisonApplied`, `glitch`, `heal`, `t` | Missing optional combat fields are treated as zero by the existing adapter |

Preview does **not** include rival passive levels. Package 2 does not invent them.

Own roster `pets[].stats` and rival preview `stats` are different projections (`effective_stats` vs combat-normalized totals). They are shown separately and never subtracted.

There is no shield HP field on these contracts. `iron_fur` is presented as incoming-damage reduction.

Live matchmaking still cannot preview a rival before the duel: `_state()` and `_queue_projection()` set `opponent: null`.

## Files

### Changed

- `js/arena.js` — flag probe, lazy helper load, preview/replay/passive hooks
- `js/boot_loaders.js` — Arena cache-bust query only

### Added

- `js/arena_duel_evolution.js`
- `css/pet_arena_duel_evolution.css`
- `vendor/gsap/3.12.5/gsap.min.js`
- `vendor/gsap/3.12.5/LICENSE.txt`
- `tools/verify_pet_arena_pkg2_mobile.mjs`
- `integration-packages/pkg2-pet-arena/INTEGRATION_PACKAGE.md`
- `integration-packages/pkg2-pet-arena/pkg2-from-7efbfccd.patch`

### Left untouched

- `js/arena_pixi.js` — unused legacy Pixi overlay, not loaded by `index.html`. Left in place so rollback stays isolated.
- `js/pet_sprite.js` — existing Canvas sprite runtime already covers idle/attack/hurt/dodge. Package 2 draws a separate stage overlay and does not change sprite contracts.
- `css/pet_arena.css` — production stylesheet unchanged; Package 2 CSS loads only when the flag is on.
- Backend settlement, economy, daily caps, and combat resolution.

## Bundle size delta

Measured from `7efbfccd56a12104387335b81d3e375bc6eb1bbc` with gzip level 9.

| File | Raw bytes | Gzip bytes | Raw delta | Gzip delta |
| --- | ---: | ---: | ---: | ---: |
| `js/arena.js` | 134597 | 36388 | +2641 | +773 |
| `js/boot_loaders.js` | 25882 | 5007 | +23 | +12 |
| `js/arena_duel_evolution.js` | 15074 | 4916 | +15074 | +4916 |
| `css/pet_arena_duel_evolution.css` | 3120 | 869 | +3120 | +869 |
| `vendor/gsap/3.12.5/gsap.min.js` | 72214 | 28073 | +72214 | +28073 |
| `js/pet_sprite.js` | 11812 | 3575 | 0 | 0 |
| `css/pet_arena.css` | 61671 | 14059 | 0 | 0 |
| `js/arena_pixi.js` | 19781 | 6092 | 0 | 0 |

Flag OFF runtime delta: `arena.js` + `boot_loaders.js` only = **+2664 raw / +785 gzip**. Helper, CSS, and GSAP stay unloaded.

Flag ON extra download: **90408 raw / 33858 gzip** (helper + CSS + GSAP).

## Dependencies and assets

- Vendored GSAP 3.12.5 core only. Standard no-charge license: https://gsap.com/standard-license
- Existing local passive icons under `/images/pet_arena/v1/passives/*.webp`
- Existing Frostbound Ring stage art already used by LIVE Arena
- No new backend routes, no new combat engine, no Pixi/Phaser

If GSAP fails to load, lunge/recoil falls back to a short CSS transform. Reduced motion skips GSAP, Canvas flashes, and HP delta chips; why-cards still render.

## Rollback

One-step code rollback from this baseline:

```bash
git apply -R integration-packages/pkg2-pet-arena/pkg2-from-7efbfccd.patch
```

Independent runtime kill switch, even with the files present:

```js
window.AH_PET_ARENA_DUEL_EVOLUTION = false;
```

or open Arena with `?pkg2=0`.

## Verification

Headless Chrome, contract-faithful fixtures, flag ON:

- widths `320`, `390`, `430`
- zero horizontal overflow
- visible buttons/selects/summaries `>= 44px`
- zero page/console errors after filtering static asset 404s
- rival preview stats, replay playback, Phantom Step why-card

Command:

```bash
PET_ARENA_CHROMIUM=/usr/bin/google-chrome node tools/verify_pet_arena_pkg2_mobile.mjs
```

Flag OFF smoke: helper not loaded, production “Rival combat stats” disclosure remains.

`tools/verify_pet_arena_browser.mjs` currently fails on this LIVE baseline before Package 2 as well (`Equip companion` wait). That failure is pre-existing.

## Rook activation notes

1. Apply the patch onto `7efbfccd56a12104387335b81d3e375bc6eb1bbc`.
2. Leave the flag off and confirm LIVE Arena is unchanged.
3. Enable the flag in a controlled session.
4. Preview an automatic-defense rival, play one practice replay, confirm why-cards, then disable the flag to confirm rollback of presentation only.
