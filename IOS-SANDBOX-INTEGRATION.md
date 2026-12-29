# Nova Streak — isolated iOS sandbox integration and evidence (29 December 2026)

**Not a production release or a device sign-off.** Branch: dev/nova-streak-ios-sandbox-integration, based on refund reconciliation c30400b6582520cabd5df8ca5063485f7044459e. Founder build f3526e2c3bcc7b74d6dcc70c4ecd87a880112585 and main 5b2025f738c7b0dca9c1912d09bcdd212d18e4b8 remain untouched. Independent security review remains required.

## Native integration

The simulator-only Swift experiment uses verified StoreKit 2 Sandbox transactions and the sandbox ledger's authenticated HTTP service. It passes the server-issued appAccountToken to StoreKit, submits only the signed JWS, and finishes a verified transaction only after the server has committed the grant and issued a matching acknowledgement (transaction, product, account, environment). Duplicates can recover the same acknowledgement without another credit. Refund/review responses are not delivery confirmations. Unfinished transactions remain available for recovery; verified updates trigger a coalesced recovery pass. Cancelling/pending does not grant rewards. No web bridge, gameplay wallet, native permanent-purchase handling, or production ledger has been connected.

All three compile guards (DEBUG, simulator, NOVA_SANDBOX_PAYMENT_TEST) and explicit runtime NOVA_SANDBOX_STOREKIT=1 are required. NOVA_LOCAL_STOREKIT=1 must not coexist. Actual sandbox purchase initiation needs separate NOVA_SANDBOX_ALLOW_PURCHASE=1. Neither switch nor custom compile condition is in the existing scheme. Verified AppTransaction.shared must identify Sandbox and the correct app bundle must be running. Only the two proposed sandbox coin-pack IDs are accepted. Ordinary founder build remains unchanged, including local StoreKit and ads. Existing native release build blocker stays in place.

The native test screen is not a customer-facing UI. It takes a manually entered disposable sandbox recovery credential in memory only, uses a fixed loopback endpoint, ephemeral HTTP session, and refuses redirects. The server refuses non-loopback and browser origins. This is **not production network security**; no credentials persisted or supplied by JavaScript. No arbitrary ATS relaxation or hosted endpoint added. Native source not compiled here; Apple SDK availability, actor/Swift compatibility, actual AppTransaction behavior and simulator loopback connectivity require Mac verification.

## Evidence from isolated Linux workspace

- 68/68 root Node tests; 38/38 backend Node tests (106 total, 0 failed/skipped).
- Prior refund fix checkpoint: 33/33 backend tests and both GitHub push workflows reported success; independent auditor sign-off not yet recorded.
- Five new backend tests use actual local HTTP plus controlled verified-transaction fixtures: exact acknowledgement and restart/replay; rejected invalid signature, wrong environment/account, invented fields; review/refund withhold acknowledgement; parallel duplicate delivery; client disconnect while verification held then retry (one durable grant).
- Three new static Swift/source-contract checks (guard conditions, verified delivery and finish ordering, loopback/credential isolation). Not a native compile or a runtime Swift test.
- Bundled assets, CSP, cache version, offline tests passed; root and backend npm audit both reported zero known vulnerabilities. Deprecated transitive jsrsasign 11.1.5 still requires maintenance resolution/independent review; audit is not proof of safety.
- Browser menu interaction tests passed at 320x640, 390x844, 430x932 CSS viewport sizes with controlled native mocks. Browser security smoke passed: boot/audio assets, CSP, concurrent sessions, reward persistence and damaged save recovery.
- Browser stress test: 1,860 accelerated simulated game seconds, 323 normal collision/retry runs (longest ~19s), zero page errors. Post-GC JS heap 2,772,388 -> 3,622,992 bytes. A 15-second wall-clock frame sample returned 208 frames, median interval 33.4 ms and p95 300 ms on shared Linux headless Chromium. Not an iPhone benchmark: uneven frame times warrant follow-up; heap growth does not prove a leak or absence of one. No sustained single 30-minute run was performed. Synthetic native scene inactive/active events stopped music, froze gameplay, and resumed music only after user resume. No actual calls, Bluetooth/audio route, battery or thermal tests.
- Run browser stress against a fresh test build (npm run build), with playwright-core available through NODE_PATH and CHROME_BIN pointing to a working Chromium: node scripts/browser-soak.cjs. All network requests are local test assets; no ad SDK or Apple purchase occurs.

## Remaining checklist evidence (no new physical rows closed)

| Case | Evidence now | Still required |
|---|---|---|
| P01 cancel | Founder previously reported pass; do not repeat unless affected | Record exact version/balance on final regression |
| P02 local packs | Founder previously bought local test products | Exact current build grant and price evidence |
| P03 interrupted | Adapter mock; HTTP client abort/retry and restart fixtures | Native Xcode unfinished transaction after force quit; genuine Sandbox disconnect later |
| P04 pending | Adapter controlled mock | Xcode Ask to Buy approve/decline |
| P05 duplicate | Adapter mock, HTTP concurrent/replay/restart, durable refund suite | Xcode repeated refresh/finish and balances |
| P06 restoration | Permanent-entitlement adapter mock | Xcode restore twice and fresh test profile; Sandbox cross-device entitlement later |
| P07 refunds/revocations | Permanent mock + full/proportional refund, reversal, concurrency, rollback and migration fixtures | Xcode actual revoke and refund; actual Apple Sandbox signed notification/refund reconciliation |
| P08 network failure | Adapter mock; actual loopback abort/retry | Physical network loss; Apple Sandbox network failure (local StoreKit is not Apple payment network) |
| A01 revive/countdown | Adapter/browser mocks; prior founder rewarded ad test | Current physical countdown, no manual resume |
| A02 30s magnet | Automated game and adapter simulations | Device full duration, no stack |
| A03 double coins | Automated adapter simulation | Physical ad completion and exact balance |
| A04 cancel/failure | Mock sequencing, dismissal, failure and no-reward tests | Device cancellation and unavailable network |
| A05 cadence | Mock frequency limits; founder previously reported 3-run success | Full measured device limits and no active-play ads |
| A06 remove ads | Prior founder purchase/pass, mock restore/revoke | No repeat basic test required now; final entitlement/cadence regression |
| A07 decline consent | Automated fail-closed consent tests | Real UMP/ATT as applicable, privacy options and ordinary gameplay |
| U01 small/large/safe areas | Browser three-size layout assertions | iOS Simulator and physical small/large device tests, actual safe-area insets |
| F01 long session | Accelerated repeated runs only | 15–30 minute physical session |
| F02 frame rate/memory | Linux JS heap and frame sample, timing concern noted | Xcode Instruments Core Animation/Allocations on devices |
| F03 battery/heat | Not measurable here | Real device Energy/thermal/battery measurements |
| F04 audio interruptions | Synthetic scene pause/resume; prior founder sound works | Real audio routes, phone call, silent mode, resume |
| D01–D04 offline/save/interruption | Browser offline, save recovery, scene events | Real device install/update, lock, background, force quit and airplane mode |

## Next genuine native test gate (not performed)

On a Mac, retain the ordinary founder scheme and backup. First compile the unchanged Debug app and the explicitly opted-in simulator-only configuration; do not alter the shared scheme or release safety guard. For genuine StoreKit Sandbox testing, the proposed sandbox SKUs must exist in the appropriate Apple app/account, Apple's verified PKI roots must be obtained from official sources, and the local Node service and disposable account must be set up per payment-backend/README.md. No paid hosting is required for the loopback experiment. Use a separate local scheme with Xcode StoreKit configuration disabled; use only a designated sandbox test account. Confirm the native app's verified environment before enabling any sandbox purchase experiment. If preflight fails, stop rather than removing guards. Do not paste a token into chat, a command history or source. Test a fresh isolated account, never erase the founder's game progress. Record native compile, configuration, product lookup, transaction, exact balances before/after and retry/relaunch evidence. No actual Apple account or product setup was performed here.

Production gates remain: trusted identity/account recovery, permanent entitlements, game economy integration and safe spending, PostgreSQL transactions/migrations, authenticated HTTPS, Apple signed notifications and reconciliation, refund policy and audit, Google server-side reward verification for paid economy, legal/consent and SDK privacy, physical matrix, clean archive and explicit approval. See IOS-RELEASE-READINESS.md, IOS-PAYMENT-ARCHITECTURE.md and payment-backend/REFUND-SECURITY-REVIEW.md. Do not upload to TestFlight or enable live monetisation.

Official API references:
- https://developer.apple.com/documentation/storekit/apptransaction/shared
- https://developer.apple.com/documentation/storekit/transaction/unfinished
- https://developer.apple.com/documentation/storekit/transaction/finish()
- https://developer.apple.com/documentation/storekit/product/purchaseoption/appaccounttoken(_:)
