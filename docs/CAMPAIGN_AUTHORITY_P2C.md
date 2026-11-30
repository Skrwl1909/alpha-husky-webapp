# Campaign Authority P2-C — matching backend required

Canonical campaign missions use the server's existing recover transport:
Breach (ELIMINATE, null objective), Recover Signal, Courier, Hold, Guardian.
The War Table only offers these encounters when the backend advertises them.
The handshake requests recoverAuthorityVersion=1; turns and legal actions
come from server snapshots. No campaign report or local trace flag is sent
to the settlement endpoint. A confirmed receipt is required to navigate
after a terminal result, including defeat. The existing story feedback on
Broken Signal wins and campaign results on Dead Relay remain in place; only
an actual confirmed first-clear point is displayed.

The worker is separately built with tools/build_campaign_authority.mjs;
it reuses existing legal action/AI rules and authored campaign variants.
Legacy workers, character balance and Field Ops rewards remain unchanged.
The target backend pins worker SHA-256
8bf0622315360d8ba96b8d1f125e5c75b58d7de2d0a0ded9d0024e53cc1e8384.
The P3-B Reward Guide uses the same DTO and receives the five first-clear
routes through its established discovery endpoint.

The build and transport fixture are not live production QA. Require coherent
backend/frontend release and resolve pre-P2 active local-only campaign attempts
before rollout. No production deployment is implied by this change.
