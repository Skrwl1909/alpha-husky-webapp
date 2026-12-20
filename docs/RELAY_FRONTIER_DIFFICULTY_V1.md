# Relay Frontier: difficulty after the presentation pass

**Physical baseline:** the owner cleared all three Rookie arenas in about one minute on Lv.190 (S26 Ultra). This is one developed-account observation, not a target or a fresh-account failure. Presentation V1 leaves that route, access, enemy stats, cooldowns and XP exactly as shipped.

**Next playable increment: Veteran, opt-in after one Standard clear.** Use the same three rooms and a named fixed profile keyed by `difficultyId + encounterVersion`. No level gate, build matching, adaptive HP or change to Standard. Expose the choice after the first clear and on the existing expedition entry card. Run start locks the chosen tier and version next to the existing frozen player build. No mixed-tier run, no forced grind, no extra arenas needed. Practice/retry keeps its established semantics.

| Arena | First fixed Veteran tuning to playtest, not ship values |
| --- | --- |
| Carrier Outpost | Two short staggered packs: opposing Chaser approach vectors, then a rear Shooter. Use the separation to reward deciding when to save Howl. |
| Surge Conduit | Stagger two Shooter angles against the existing surge timing; preserve the advance warning and a safe movement path. Avoid overlapping patterns that remove every escape route. |
| Vault Lockdown | Sentinel charges from two preset angles; each dodge earns the existing clear recovery window. Introduce an add once at a fixed encounter phase, not on every charge. Preserve ability to punish with either melee or a correctly timed Howl. |

Keep the enemy HP and damage profile fixed per difficulty. Pick values *after* matched runs with fresh, mid and developed gear on the same fixed Standard/Veteran scenarios. Stronger gear must translate into fewer attacks/risk windows, not proportionally tougher enemies. Prefer pressure and readable combinations to sponge HP. Start with two modes only; a future tier is a data profile plus a versioned set of encounter differences, not an automatic numeric ladder.

**Authority:** a Veteran trial can be explicitly non-rewarding; a production progression tier needs its own server-owned tier/version admission and record before credit. No bonus XP, new materials, Atlas points, rankings or client-only paid clears are approved by this presentation patch. A reconnect must respect the frozen tier/build and never double-settle.

**Quality gate:** repeat the fresh Standard run with the same enemy/base skill timings, then do matched developed Standard/Veteran runs to compare time to first engagement, completion time, actual attacks avoided, usable recovery windows and voluntary replay. Check Lite and Reduced Motion as well as full VFX. Use authenticated S26 play as the feel test, not scripted Chromium FPS.
