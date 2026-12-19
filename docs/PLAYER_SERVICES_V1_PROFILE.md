# Player Services V1: own-profile Player ID
Local only, independent of Identity and Frostbound release refs.

- Existing authenticated `POST /webapp/profile` returns optional
  `profile.playerId` (canonical format `AH-<32 uppercase hex>`).
- Character and own Field Record offer copy access. Remote Field Record never
  uses a playerId from its response. Older or malformed payloads hide the
  module. No identity, login, recovery or linking values are displayed.
- No new endpoint, credentials, requests, persistence, console output or
  sharecard data. Read-only control/manual selection works if clipboard is
  denied by the WebView. The popup uses the current signed auth scope, drops
  stale responses on account changes and never saves the ID to browser storage.
- The ID is a support reference, not login, entitlement or proof of control.
  The same already-linked account should present the same ID across clients;
  distinct independently created characters remain distinct.
- Browser fixtures run actual Profile/Field Record UI code and existing profile
  loader with isolated response adapters. Telegram signed-data shape at 320px,
  browser session shape at 390px and Android token shape at 430px. Not real
  authenticated staging traffic, device acceptance, or live accounts.
- Reconcile only after Identity and Frostbound pass. Future release: pin the
  BE key and baseline, verify signed own profile and absence on public routes,
  verify same ID on an already-linked disposable account across clients,
  no change to sign-in or selected gear, then verify clipboard on S26/WebView.
  FE can be rolled back independently. Never rotate the identifier key as a
  workaround or use the ID for auth. Owner's GM write flag stays disabled.
