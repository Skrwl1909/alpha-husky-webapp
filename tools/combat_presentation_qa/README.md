# Dead Air presentation A/B (local only)

A is the existing V3 combat presentation. B enables the local, in-memory RC4 observer: real contact and defeat events are matched to approved identities and decoded atlas images. Both variants use the real TacticalApp, store, browser controls, and host response parser. Transport is intercepted in the isolated test page and supplied by a sanitized, real local gateway recording; this is not a general combat server or a production environment.

From the frontend root, using the repository's installed Vite/React/Playwright dependencies:

```bash
COMBAT_QA_SERVE=1 COMBAT_TAPE=tools/fixtures/combat-presentation/dead-air-staged.json \
  node tools/combat_presentation_qa/verify_ab.mjs
```

Open the printed `http://127.0.0.1:4173/guide` address (override port via `COMBAT_QA_PORT`). Open A and B from the guide in separate tabs. Follow the ordered commands in each tab, including choosing a target for attacks and skipping field transmissions as needed. Off-tape inputs do not advance the recording. Refresh to start again. Staged exercises the exact Hound Bulwark hit and defeat; Direct is useful for verifying that the Hound Bulwark animations are **not** reused on other Hound archetypes. The guide is outside the game layout.

Browser QA:

```bash
CHROMIUM_EXECUTABLE=/path/to/chromium \
COMBAT_TAPE=tools/fixtures/combat-presentation/dead-air-staged.json \
COMBAT_QA_OUT=../ab-staged \
  node tools/combat_presentation_qa/verify_ab.mjs
```

The default browser matrix covers A and B at 390 px, reduced motion and a mid-run rejoin at 320 px, and deliberately failed atlas requests at 430 px. It asserts exact outgoing commands, stable engine outcomes/HUD timing vs confirmed events, no RC4 image requests in A or reduced motion, and verified receipt equivalence. Optional `COMBAT_VARIANTS` (JSON array) runs a smaller matrix. `COMBAT_CAPTURE=0` disables recording. When enabled, the native comparison capture writes CDP JPEG frames plus browser timestamps around the selected contact/defeat events; there is no time scaling. `results.json` contains command-by-command state, receipt, first open-board observation, atlas sizes, and measured contact. This is mobile Chromium emulation, not physical Telegram WebView or device performance certification.
