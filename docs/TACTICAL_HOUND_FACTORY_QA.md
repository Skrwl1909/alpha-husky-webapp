# Hound Factory: local confirmed contact candidate

Base source: `5e04e9f4`, tree `6c2098cf1a5c8f0f2e86c0b3c3d4fa05ce04dfd5` (released #440 runtime equivalent).
No publishing, production, backend, stat, reward or APK change.

## Render ownership

One existing hostile MotionActor, created by actual positive damage to the
confirmed target. Predecode before the scene so late/malformed sheets cannot
replace existing art during an animation. Admit only in live Standard Hybrid,
and only when the attacker and target are on the same row and a direction is
lateral. Existing `hostile-strike` at 42% maps to Bulwark/Courier. Skirmisher
Factory applies exclusively to `hostile-maul` at the existing heavy 49% point.
Its ordinary Strike keeps the existing strip. Front/back, diagonals, Guard,
sprint, miss/zero damage, historical replay, Lite, Reduced Motion and failed
assets keep their unchanged accepted presentation. There is no additional
impact, audio, projectile, timing or unit motion. No full directional atlases
or private master files ship.

| Runtime WebP | Bytes | SHA-256 |
| --- | ---: | --- |
| bulwark-strike | 193410 | 2d06e810bbd38d2fe3a95f6f1c519bbc0a105fc71be2f5bd92cb0a0b1f5bc7f1 |
| courier-strike | 207768 | fe29ae43a6fc29229368a552bdb2a0f02a0468ae594676f25e8890664bf9571f |
| skirmisher-maul | 213852 | 4cd03da4aaeb647af9b78d9826be20b00ed1d0331746613881d45aca24ed1d70 |

The three sheets add 615030 compressed bytes in all; room with all three
would decode at most 9.375 MiB as one RGBA surface per sheet, not measured
GPU memory. Each is 1280×640, 4×2 of 320 px cells, contact cell index 3.
Bulwark and Courier are byte-identical to the earlier local QA candidate.
Skirmisher v1 pack SHA-256 b201d744077ee24dbacc8be85827f8dcb5d4662b1faa316f8737fb311c50621f.
Its 2048×1024 proposed MAUL source
`24ec66a7d2c537e9bf491ebaec3fcab98315cc0867f4b061379c0759c1531018`
was decoded, cropped independently to each 512 px cell, resized by Pillow
Lanczos to 320 and assembled in the same grid (WebP quality 82, method 6);
no content was redrawn. Canonical still hashes match the private manifests.

**Marksman HOLD.** Its 390px diagnostic showed rooted Pulse at the unchanged
242 ms and one existing beam, but the source handoff itself identifies
ambiguous muzzle orientation. Playback did not resolve direction from the
canonical image. Reject the new strip for this candidate; keep existing Pulse
Shot/Target Lock, their gameplay and original visual path. Disruptor unchanged.

## Local checks

`CHROMIUM_EXECUTABLE=/tmp/chromium node tools/verify_hound_factory_browser.mjs`
exercises actual BattleScreen over isolated legal engine strikes. The existing
Courier and Field Survival gateway recordings are independent command/result
parity checks. For the Survivor contact probe set
`HOUND_FACTORY_QA=1 UNIFIED_PRESENTATION_QA=1` and run
`tools/combat_presentation_qa/verify_survival_motion.mjs`.
The gateway is replayed locally, not contacted. No mobile GPU or physical
acceptance is claimed.

Observed in Chromium: 14 legal engine/renderer checks across 320/390/430 px;
the captured Field Survival tape used the actual new Maul from h4 to Alpha at
step 11 (46 confirmed damage), with 18/18 identical commands and the same
+8 XP/+16 Bones receipt in each configuration. The Courier tape completed
21/21 commands in Standard, Lite and Reduced Motion, with identical
settlement. Canonical bundle was reproduced twice. Device QA still required.
