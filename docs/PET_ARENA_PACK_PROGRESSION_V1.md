# Pack Progression & Pet Arena V1

Merges and activation require owner approval. This change adds presentation and shared HTTP entry points to existing Pet Arena; it neither launches a new PvP mode nor changes Tactical Ops workers or balance.

- War Table links the equipped companion to Arena passives; My Pets can inspect a companion without equipping it. Pet Arena starts from the existing equipped-pet workflow and follows the existing free queue and Shadow practice rules. Legacy Telegram remains the alternate entry.
- Arena upgrades spend the existing Rune Dust and Moonstone Orb. The preview and receipt come from the server and only the selected companion changes. Arena passives do **not** enter Tactical Ops. In Core-eligible Tactical Ops attempts, the already-shipped Brace, Hamstring and Dampen kit still uses the accepted server snapshot. Pack Mastery and the Atlas are unchanged.
- The arena shows an opponent after matchmaking, not a proposed build or an invented ready-time. HP, hits, crits, dodges, statuses and passive effects are projected from the existing server duel. Replay, skip and reduced motion do not affect play or settlement.
- Artwork is lazy, local WebP under `images/pet_arena/v1`: Frostbound Ring (1086×1448), nine keys from ARENA_PASSIVES and three archetype emblems. Source archive SHA256: `7dd4ba29f9fdd38c7a673498eb89f1c2023bf17b5973f003e5f17b560c411f66`. The per-file hash manifest is `docs/PET_ARENA_ART_V1.sha256`. The supplied art augments existing PET assets; no rigs, animations or new Arena modes.
- Baseline evidence: 36 First Session browser cases, browser Exit and accepted runs at 320/390/430px plus desktop, 144 objective recovery boundaries, 108 Atlas growth views, and a rebuilt Core worker byte-identical to the shipped artifact. Test Mobile Chromium is not physical Telegram or a test of engagement.

## Known balance detail deliberately not changed

Preview values are taken from the real engine rather than the old descriptions. Backstab and Glitch Burst do not follow their old Telegram copy. The existing engine treats Void Howl's penetration value at or below one as a fraction, and values greater than one as flat points. That crossing can make a nominal upgrade less effective on some targets. The preview shows the real before/after instead of promising improvement; no rebalancing is included in this release.

## Owner acceptance in the existing Mini App

1. In My Pets, inspect two owned companions and verify opening a passive does not equip it. Check archetype and Arena-only labeling. Try an upgrade on an account with sufficient resources; verify the before/after effect and the exact single debit. On an account without enough materials, there should be no charge.
2. In Arena, queue the equipped PET, then play the resulting duel or use existing Shadow practice if it becomes available. Watch one full replay and skip one. Compare actual HP, damage, crit/dodge and passive cues to the server result. Close/reopen during queue and after the result.
3. From War Table Command, open the equipped companion and return explicitly. Resume an earlier Tactical Ops attempt; confirm its saved composition stays the same. Check an existing qualified new operation separately if desired, not Campaign Replay.
4. At phone width, verify both pets stand on their rings, including against a bright background; tap targets and captions should stay legible. Note which passive changed an outcome, and what would make a second duel worth playing. Technical success alone does not establish engagement.
