# CNC v3: local authored left hit only

Base: immutable #441 candidate `1923565649b38740c8fc43ace5462f32ce85c63f`,
tree `0715185d36d7009de66031e2aa60d71b522b73b9`.
No merge, production update, gameplay, rewards, or Android change.

CNC previously mirrored a right-facing pose for a hit from the left, visibly
switching spear hands. In live Standard, for the existing confirmed lateral
nonlethal CNC hit, use the authored left profile if decoded and armed while
idle. The pose is not mirrored. Use the same canvas anchor and existing
95 ms hit-to-rest cadence; the accepted body remains at the same logical
position and hit area. Right/vertical, unsupported sprites, normal movement,
combat actions, lethal hits, historical replay, Lite, Reduced Motion and
missing or wrongly sized art retain the old path.

Private source `cnc-v3.zip` SHA-256
`7e674d68978675c7c8fc35c4aac2175279e99e00abe663543adea9870968614d`:
CRC, all 99 SHA entries, both canonical master files byte-identical.
Package front is Grok's v2 and is not the accepted runtime front in this tree.
The admitted QA strip crops v3 `left.webp` cells 16 (hit) and 0 (rest), in
that order, and is losslessly encoded from the decoded pixels: 256×184, 26968
bytes, SHA-256 `a149ddde1b2142a8e8905113a19d4f70775fbb941fbd0c79c7cf17fa836600dc`.
The last opaque row (alpha >40) is 179 in both cells. No other v3 asset ships.

`CHROMIUM_EXECUTABLE=/tmp/chromium CNC_V3_QA_OUT=/tmp/cnc-v3 node tools/verify_tactical_cnc_left_hit_browser.mjs`
passed 11 cases using the existing engine and BattleScreen at 320/390/430:
14 confirmed damage to CNC, 70 HP left, unchanged 231 ms enemy contact.
The real canvas painted both cells, unchanged across fallback bounds, with
no extra asset requests on Lite, Reduced Motion or Replay. Original
CNC-right and Shadow-Mend checks passed through the existing P5 harness.
These are isolated fixture/Chromium checks, not signed production or S26.

**Hold** other directions, all attacks/idle/defeat, v3-wide integration and
physical acceptance. New profile is a creative reconstruction pending owner
art approval. Main visible change is animation anatomy, not a visual
overhaul; at native board scale the current contact ring partially covers
the body. No release cache marker is changed in this local lane.
