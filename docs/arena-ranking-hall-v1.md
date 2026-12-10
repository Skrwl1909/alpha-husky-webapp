# Hall of Champions · ranking presentation successor
An independent frontend follow-up after the sealed FE405 composition. Released baseline (main, after FE #405): `59834adc3c29daf5a7099367efafa6a492d01a95`. Not required to finish the competitive rollout.

Rank rows, scores, placements, personal records, qualification, challenges and matchmaking remain server-owned. Tactical renders the existing `state.leaderboard`; Pet consumes the existing `/webapp/pet-arena/ranking`. No new endpoint, rating rule, gate, retry, wallet, or PvP action. Only actual first/second/third positions use the three decorative images. The empty list draws no podium. Assets load only when the ranking is opened; fallback cards remain legible if an image fails. DOM order follows rank; visual order is silver–gold–bronze. Existing CTA remains in the same mode. No motion is added. The Tactical podium devotes more card height to the monuments; silver and bronze step down to a shared artwork baseline, with an elevated gold champion. Scores follow wrapping names instead of being separated by the tallest name's reserved space. The Pet podium also stages a larger gold monument. All three existing WebP files are reused byte for byte.

The artwork originated in the Alpha Husky project Library: `Złote podium mroźnych mistrzów.png` and `Srebrny i brązowy podium lodowych twierdz.png`. Each is a project-generated transparent source. We used its isolated podium shapes, with no embedded name, score, avatar, or UI; independent optimized WebP runtime derivatives are checked in. No external logos or stock watermarks were visible on the two sources. Three separate branded presentation/spec boards are references only and are not included. Prior ranking behavior and podium cards already existed in both arenas; this revision does not add rankings.

Local QA:
```sh
npm run build:tactical-ops
CHROMIUM_EXECUTABLE=/path/to/chromium HALL_QA_SHOTS=/tmp/ranking-a-b node tools/verify_arena_ranking_hall_browser.mjs
```
Runs the actual sealed and successor JS/CSS bundles in mobile Chromium at 320, 390 and 430 CSS px using the same synthetic DTO fixtures (not production results). Checks values, escape behavior, action target size, on-demand assets and the 2–1–3 layout. Physical Telegram validation, remote Actions and production are separate.
