# Tactical Arena mobile QA

This launcher does not use the game’s domains, bots, account data, APIs or settlement system. It runs the prototype engine in a local Node process. The mobile browser sends a setup choice or the index of an action from the current server-approved list; no player or opponent stats, state, RNG or outcome can be sent by the client.

## Play on a phone

1. Extract the QA ZIP on a computer with Node.js 22. No npm install is needed for the self-contained ZIP.
2. In a terminal opened at the ZIP root, run:

   ```sh
   node tools/tactical-arena-prototype/mobile/serve.mjs --lan
   ```

   Run without `--lan` to play on this computer only. Add `--save` to preserve attempts in the dedicated `.tactical-arena-qa` folder across host restarts. This save contains the frozen setup and command tape, not account data. Choose the same port and open the new invite URL after restarting. Do not share the invite outside your private network.
3. Connect your phone to the same trusted local network as the computer. Open the complete address printed with that computer's LAN IP (not `127.0.0.1`), including `#invite=…`. If the network isolates clients, use a private hotspot or allow the local port on the computer’s private firewall profile. Do not forward the port or expose it on a public network.
4. Pick your squad and companion, read the opposing frozen lineup, then choose Elimination or Relay Control. Deploy. Tap a move/skill and a highlighted tile, or use the full-size legal-target controls. See the after-action log, then pick a different build or mirror the start.

For a source checkout rather than the ZIP, run `npm ci` before the same launcher. The official GitHub runner or a configured Chromium can execute `node tools/tactical-arena-prototype/mobile/verify-mobile.mjs`. Optionally set `CHROMIUM_PATH`, `ARENA_EVIDENCE_DIR`, and `ARENA_RECORD=1` when the Playwright video encoder is installed. Width 390 px is Chromium mobile emulation, not Telegram hardware QA or evidence of player enjoyment.
