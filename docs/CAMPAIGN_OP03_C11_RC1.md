# OP03 C1.1 RC1 frontend

Stacked on Campaign Cinematic Archive V1. A compatible backend is required for Dead Air and protected media. C1.0 continues to use its version-1 read model and existing Cold Approach / Unverified Record authority. A separate C1.1 version-2 read and command contract owns Dead Air and the signed report; clients that do not understand it can still operate in C1.0.

## Behavior and acceptance
- Compare does not start or commit the plan. A new canonical start opens V3 Dead Air once. Resume and alternate simulation do not auto-play it.
- The confirmed run owns all combat actions, terminal inspection, pickup and extraction. Route steps and dialogue use accepted server state; no playback event can send those actions. The extracted ally is the one reported by the server, not a default character.
- Only verified canonical settlement displays the immutable Signed Report. The route remains unverified. Alternate Tactical Simulation does not replace the canon or issue a reward. Optional faction comments are not shown without verified faction mapping.
- The archive replays Cold Approach, Unverified Record and, after canonical settlement, Dead Air. Backend-protected current-build media; captions and static alternative remain in English. Archive sound, skip, and fallback are read-only. Historical public copies cannot be revoked here.
- For Chromium acceptance, run the isolated C1.1 QA harness on loopback and use `node tools/verify_campaign_c11_browser.mjs` with `C1_QA_URL` and optional `CHROMIUM_EXECUTABLE`. Only the test harness uses prerecorded legal *commands* to reach checkpoints; production has no alternate proof or debug endpoints. Media, snapshots, receipts, and settlements come from the real server and worker.
- Physical Telegram WebView on Android/iOS, deployment, and enabling the flag are separate review gates. No economy, OP04, or canonical copy changes beyond approved V3.

## Review follow-up: directive and mobile transfer
- The same BattleScreen director receives the original server battle snapshot plus the confirmed Dead Air phase. Its legacy directive and priorities for threats, targeting and resolution are unchanged. Run the unchanged P0 guard and the expanded P5 checks.
- Test the three original clips with `node tools/verify_campaign_cinematic_slow_browser.mjs`. Set `C1_CINEMATIC_SOURCE` to the four approved files from the protected backend (three MP4s and the Dead Air poster) and optionally `CHROMIUM_EXECUTABLE`. The test verifies their checksums, throttles the actual response to 1.6 Mbps plus 150 ms initial latency, and exercises playback, skip, captions, and static fallback. It never makes a production request.
- The client now separates the 30-second protected download budget from the 6-second decoder startup budget and the 12-second poster-only budget. Skip and Read instead remain available while downloading. No change to authentication, media eligibility, event settlement, or report state.
