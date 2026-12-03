# Campaign Cinematic Archive V1

The War Table replays earned scenes without starting or resuming an encounter. In C1.0 both scenes become available after a verified Cold Approach clear; the discovery is available before the existing ACK so the original viewing action still works. There is no local unlock cache. A first-pass arrival still opens only for a new accepted run. English text and captions, caption on/off, sound opt-in, skip, focus return and reduced-motion/failed-media fallback. Replays never submit any progression action.

## Companion server

Deploy to isolated QA with the protected media companion before validating on Telegram. The archive build removes the two publicly served MP4s from its own static tree. It uses authenticated, bounded, no-store POST responses and temporary browser object URLs. Do not fall back to old static asset URLs when the server is missing or denies access. Deployments that were already published can retain previously public URLs; this change cannot retroactively revoke copies, previous deployments or Git history. Existing poster/text fallback and old deployment behavior are not DRM.

## Verification

Use the exact C1.0 + PR #15 + protected media HTTP adapter, real worker and isolated account fixture with the repository's browser verifier. Covers existing first-pass behavior, archive repeat playback, no changes to the accepted state, physical widths 320/360/390/430 CSS px, and mobile media options. Physical Telegram WebView acceptance remains a separate gate.
