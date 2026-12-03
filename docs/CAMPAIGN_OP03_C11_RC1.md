# OP03 C1.1 RC1 frontend

Stacked on Campaign Cinematic Archive V1. A compatible backend is required for Dead Air and protected media. C1.0 continues to use its version-1 read model and existing Cold Approach / Unverified Record authority. A separate C1.1 version-2 read and command contract owns Dead Air and the signed report; clients that do not understand it can still operate in C1.0.

## Behavior and acceptance
- Compare does not start or commit the plan. A new canonical start opens V3 Dead Air once. Resume and alternate simulation do not auto-play it.
- The confirmed run owns all combat actions, terminal inspection, pickup and extraction. Route steps and dialogue use accepted server state; no playback event can send those actions. The extracted ally is the one reported by the server, not a default character.
- Only verified canonical settlement displays the immutable Signed Report. The route remains unverified. Alternate Tactical Simulation does not replace the canon or issue a reward. Optional faction comments are not shown without verified faction mapping.
- The archive replays Cold Approach, Unverified Record and, after canonical settlement, Dead Air. Backend-protected current-build media; captions and static alternative remain in English. Archive sound, skip, and fallback are read-only. Historical public copies cannot be revoked here.
- For Chromium acceptance, run the isolated C1.1 QA harness on loopback and use `node tools/verify_campaign_c11_browser.mjs` with `C1_QA_URL` and optional `CHROMIUM_EXECUTABLE`. Only the test harness uses prerecorded legal *commands* to reach checkpoints; production has no alternate proof or debug endpoints. Media, snapshots, receipts, and settlements come from the real server and worker.
- Physical Telegram WebView on Android/iOS, deployment, and enabling the flag are separate review gates. No economy, OP04, or canonical copy changes beyond approved V3.
