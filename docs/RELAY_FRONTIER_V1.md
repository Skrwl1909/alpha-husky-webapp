# Relay Frontier V1
Open the expedition from Command Hub or World Map → Blackglass → World Exploration. The frontend hides it unless the authenticated backend advertises support. No wallet, RF01/RF02 clear, or separate Skill Tree.
 
- Carrier Outpost, Surge Conduit and Vault Lockdown share the RF02 Phaser lifecycle. Fixed enemy stats, persistent HP/cooldowns within a run, and one two-way perk choice per transition.
- The server snapshots canonical equipment, active companion bonuses and Signal Atlas ranks. Strike gains reach; Rend gains bleed duration; Howl gains cooldown reduction. Unsupported Atlas ranks and skin combat sheets are not emulated; Alpha uses the existing combat sheet.
- Distinct procedural choreography, sound and on-contact effects for each skill. Existing project atlases and textures, no external imports or runtime changes. Reduced Motion and Lite preserve core cues.
- Reward: character XP (12 first, 6 subsequent; 3 payouts in rolling 24h). Stage progress and last clear persist even if the player retries. No Bones, Scrap, gear, Atlas points, or leaderboard. The server enforces ownership, order and elapsed time, not individual hits. Strict V2 atomically updates XP and receipt. A replaced or abandoned run can never issue a reward.
- A shared achievement budget could link Tactical Ops and Frontier first clears to Signal Atlas later; excluded from V1.

Local browser entry test: `node tools/verify_relay_frontier_browser.mjs` with Playwright. `FRESH=1 WIDTHS=390` exercises the base starting profile; `HUB=1 LEGACY=1` also checks Hub and RF01. Browser uses disposable profiles; backend tests run actual aiohttp and on-disk Strict V2. S26 Telegram performance and feel require a physical playthrough.
