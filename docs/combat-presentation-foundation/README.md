# Combat Presentation Foundation V1

Local frontend A/B, based on Tactical Ops V3 `ad6035287900ebe8688593ac07a7d8ba983c3b6c`. The default game path is A. B is explicitly selected by the local QA host; no production rollout, no change to combat engine, API, canon, progression or economy.

## Run the local QA build

Use Node 22, repository dependencies and Chromium for automated QA. To make the comparative interactive build available **only inside this computer**, run from the repository root:

```bash
npm ci
COMBAT_QA_SERVE=1 COMBAT_TAPE=tools/fixtures/combat-presentation/dead-air-staged.json \
  node tools/combat_presentation_qa/verify_ab.mjs
```

Open the local **guide** URL printed by the runner. The guide lists the next accepted commands. The isolated host serves a captured real gateway transcript; it intentionally rejects off-tape commands. Do not mistake this for live backend access, a selectable new game mode, or a hosted preview. To test the Direct route, select `dead-air-direct.json` instead. The built production-shaped IIFE stays A unless the explicit **local** QA entry enables B in memory.

## Presentation contract

- Ingress: a new, directly acknowledged canonical Dead Air action response from the same run (run ID, combat revision, frame index, before/after battle and event bundle). Request intent, simulator HP, read-only resync, and client animation do not create presentation events.
- Selection: eligible default Alpha/Howler with mapped Strike or Rend and one matching authorized damage event. Only the exact hostile Bulwark archetype may use the RC4 reaction/down clip. Custom appearance, unknown units, damage ambiguity, missing assets, reduced motion, interrupt or multi-target frame keep the original presentation. Normal foe reactions still work when only the attacker qualifies.
- Clock: authored anticipation samples before the existing contact budget; authored contact frame starts at the current V3 damage event, alongside real HP, float and response. Visual recovery does not extend the authoritative command gate. Clip load/decode never delays a player action.
- Render output: an explicitly noninteractive temporary sprite layer, positioned in the current V3 projection. The authority stores, game tile lookup, target hitbox, camera, dock and HUD remain the original ones. Do not add a separate canvas to catch touches.
- Future renderer: replace this subscriber/render sink with a spatial model renderer only when art/device QA justifies it. Keep the same confirmed-event and contact contracts. Do not plug in the RC4 demo encounter, its winner or HP rules.

## Assets and staging gate

The supplied RC4 GLBs are input references, not shipped models. The renderer exports transparent WebP atlases and a byte/angle/ground-pivot manifest; no experimental 3D code or new startup fetch on A. This sprite iteration is for testing timing and style, not the final art decision for Battlefield V2. Before an outward release: exact appearance/identity, physical Telegram Android/iOS, lower-tier device, safe areas, reduced motion, repeat focus changes, asset failures and no lost/doubled combat state. The read-only comparison has no rewards.

The evidence package includes the test report, two same-tape captured exchanges and a separately pinned source bundle. No commercial publication or merge is implied.
