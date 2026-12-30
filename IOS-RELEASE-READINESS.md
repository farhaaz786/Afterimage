# Nova Streak: iOS security and release gates (updated 29 December 2026)

Status: **founder-only Debug, NOT cleared for TestFlight or App Store.** No live ad IDs, production IAPs, subscriptions, backend provisioning, payments or submission authorized. Preserve the verified working test build.

## Current stop/go gate — 29 December 2026

**STOP: stay in direct Xcode/physical iPhone testing.** Do not move to TestFlight distribution, enable real payments/live ads, or submit the app until the founder has explicitly approved the relevant gate. A passing JS regression suite, an approved UI, or a successful local purchase does not demonstrate device or production readiness.

Order of work:
1. Complete the device and local StoreKit/advertising failure-path matrix below, including performance and resilience. Record evidence for every case.
2. Resolve defects, repeat affected tests, reconcile the independent auditor and QA findings, verify the production merge state.
3. Complete the applicable privacy, consumer, business, age, asset-rights and release architecture gates. Decide and approve the trusted paid-wallet architecture and test/sandbox separation. No real-money or live-ad identifiers.
4. Only after these gates are reviewed, plan a separate clean, distributable build and verify the native archive; explicitly obtain founder approval before TestFlight upload/distribution. Production sandbox and distribution-dependent checks can only be signed off when the corresponding environment exists; do not claim they passed in Xcode local StoreKit.
5. Obtain separate approval for production monetisation and final App Store submission after all required production and distribution checks pass.

Evidence fields for each run: date/time (UK), device/model and iOS version, exact build/commit, scheme, initial balance/progress, action, expected/observed results, screenshot/log if relevant, pass/fail/blocked, retest needed. No checklist item can be closed on a promise or mock alone.

## Version and scope

Production inspected at `5b2025f738c7b0dca9c1912d09bcdd212d18e4b8` (PR #12); initial native packaging at `ffd2fda9233fcdf75f6f24476ae461590cf0afec`; monetisation baseline `cf1eca7084d9905a8311afeffe9959aa0bebda4a`. Merge production into monetisation branch; retain iOS-specific UI and radial magnet. Production compact-ui.js is bundled for clean builds; the founder test overlay replaces rather than duplicates it. The release-blocking Swift #error is deliberate. No main changes. Independent gameplay handoff: https://github.com/farhaaz786/Afterimage/issues/13.

## Evidence and gaps

- 29 December: signed-transaction verification follow-up: official Apple Server Library verified a locally generated certificate chain and signed purchase/refund notifications through actual loopback HTTP; reject tampering and wrong trust context, 51 backend tests passed. Synthetic certificates/fixture OCSP disabled only in tests, production factory unchanged. No genuine Apple Sandbox, native compile or device pass. Previous operations-hardening CI both successful; macOS rerun cancelled without compile logs. See IOS-REMOTE-OPERATIONS.md.

- 29 December: [remote operations hardening](IOS-REMOTE-OPERATIONS.md) and [compliance worksheet](IOS-COMPLIANCE-WORKSHEET.md) completed in an isolated dev branch. 117 Node tests passed locally (68 root + 49 backend), both audits 0 known vulnerabilities. Certificate fingerprint pinning, session revocation, local backup recovery, Postgres shadow migration and fixture-only ad signature verification tested. No physical, production, compliance publication or independent sign-off inferred.

- 29 December: isolated [native sandbox integration and updated device matrix](IOS-SANDBOX-INTEGRATION.md). 68 root + 38 backend tests passed (106 total); asset/CSP/cache/offline/audits and three browser viewport checks passed. New loopback HTTP disconnect/replay evidence and accelerated browser repeated-run/audio simulation are recorded, including uneven frame timing. No new physical rows closed; native Swift compile, actual Apple Sandbox and final performance/compliance gates still open. No gameplay/UI changes, no hosting, no live ads/payments.

- 29 December: completed provider-neutral [production payment architecture](IOS-PAYMENT-ARCHITECTURE.md) proposal and isolated offline ledger model tests, plus [launch pack](IOS-LAUNCH-PACK.md) with asset inventory, listing draft, SDK and device gates. 65/65 local automated tests, asset build, CSP/cache/offline checks and npm audit (0 known vulnerabilities) passed. Model is not real StoreKit/Apple JWS verification or real backend. No new physical pass, publication, production activation or paid service. Prior ad-consent checkpoint passed both GitHub workflows; new CI pending.

- 29 December: hardened founder test ad consent checks to reject unresolved or unrecognised status even if the SDK permission flag says true. Four new consent regression groups passed; 54/54 Node tests locally. Detailed [advertising privacy release gate](IOS-AD-PRIVACY-READINESS.md) records actual code evidence and remaining native/production tests, including child-access, SDK privacy manifests and ATT where applicable. No live ads enabled and no physical checklist rows closed.

- 29 December: added eight automated recovery integration simulations executing the real JavaScript StoreKit adapter against a controlled/mock native bridge. 50/50 Node tests now pass locally. Covered error/interrupted purchase later completed via update, pending/cancelled, finish failure and process reload/replay, failed save or unavailable wallet, restore and revocation, network/refresh failure recovery, deferring updates during play/ads/background, and rejection of invalid transactions. This is not an Xcode StoreKit test, Instruments measurement, or verification of real-device behavior. No physical rows closed by these results.
- Latest code checkpoint: `7ab191a9819173b59ec58b8771b9c1128151476f` on `dev/nova-streak-ios-admob-test`. Production main verified at `5b2025f738c7b0dca9c1912d09bcdd212d18e4b8`. 42 Node tests passed locally on 29 December; GitHub Nova Streak iOS test safety and Nova Streak quality both completed successfully for this checkpoint. Browser player-menu/interaction tests passed at 320×640, 390×844 and 430×932 simulated viewports; no physical device size equivalence. A pause-overlay screenshot at 320px was visually inspected; larger screenshots timed out; layout assertions passed on rerun. Browser StoreKit mocks covered cancellation, pending, verified grant and repeated unfinished receipt, while ad mocks cover consent, callback sequencing, frequency and duplicate prevention. UIKit interruption events were simulated, and founder showed the pause screen on iPhone and approved its revised layout; the full interruption matrix remains open.
- Historical baseline: 34 Node tests passed locally; CSP and cache fingerprint checks and offline VM test passed; npm audit (online) reported zero known npm vulnerabilities. Selected changed/native configuration files scanned with repository credential patterns: zero hits; full Git-history scan and browser suite require CI. Native compilation, real SDK binaries and signatures, simulator, device and Apple distribution checks remain unverified.
- Local StoreKit: explicit Xcode environment, allowlisted local-only IDs, verified transaction objects, cancel/pending response, current nonconsumable entitlements and unfinished transactions, checksummed wallet saves and same-record ID dedup, finish after recorded delivery. Added transaction update listener: verified refresh hint only, no grant or finish from event; menu refresh only. Native compilation/behaviour not yet verified. Finished consumables cannot be restored as unspent balances from the local ledger; local test currency may be lost after uninstall and is not authoritative. Refunds require trusted reconciliation. Test progress must never migrate to production wallet.
- Test ads: Google's demo IDs only, consent gate, non-personalised requests, no automatic ads during play, optional reward one per run, interstitial policy (3 eligible runs, each >=15s, 120s in-session cooldown; disabled by default; no forced ads entitlement disables them). Reward must now await both native earned callback and dismissal. Callback is NOT cryptographic server-side verification. Direct developer test button is founder-only. On a local transaction update interstitial testing is disabled conservatively; re-enable after refresh if testing.
- Clean packaged JS excludes simulated purchase wallet and trial grants. Source test UI and private keys must never ship in release. Existing native scheme explicitly disallows archiving and Swift prevents Release build. Release project must be independently constructed/verified; a clean HTML bundle alone is not a distributable native release.
- Gameplay: tests directly exercise locked stages, stars, power price/stock, stale upgrades, first-clear rewards, purchase save rollback. Menu-state guard and durable result presentation concerns referred to primary workflow; do not independently edit shared gameplay. Local checksum/backup is corruption detection, not anti-tamper or financial trust.

## Critical production payments gate

The founder approved isolated paid-wallet backend development, not real payments. Recommended: start non-consumable no-ads and cosmetics using verified StoreKit 2 entitlements (native, restore/updates/revocation handling; no local claimed Boolean as authority). Defer paid coins unless backend approved. Alternatives: all paid coins + earned coins in server-authoritative ledger; offline earned progress remains provisional and cannot mint trusted paid currency. Authenticated recovery identity (account or recoverable pseudonymous identifier, user deletion and privacy), appAccountToken binding, unique transaction ID + immutable events, verify Apple JWS server-side (bundle ID, environment, product, transaction and account), atomic database credit and receipt insert, idempotent retry; finish only after durable acknowledgement. Use Notifications V2 refunds/revocations, reconciliation/history for outages, no automatic re-grant of spent coin packs, transparent refund/negative-balance handling with support. Secret signing keys stay backend only; sandbox and production separated. For economy-affecting ads, use signed Google SSV callbacks and unique reward IDs with per-player/run binding and replay defense. No server provisioning authorized. Supabase example free prototype then $25/month Pro database baseline before usage, taxes, backups/monitoring and operational expenses; no promise of fixed cost. The sandbox-only backend exists; no production backend currently.

## Physical and simulated tests — record device, build, time, result and notes
Only individually evidenced granular rows below may be marked passed; remaining aggregate cases stay pending. Prior founder reports cover installation, basic gameplay, haptics, sound, local shop purchases, test rewarded/interstitials and no-forced-ads. Do not erase the founder's actual progress to test recovery; use separate test device/profile/backup.

| Scope | Test and expected result | Status |
|---|---|---|
| Xcode/physical | Install/update same bundle ID; launch offline; prior progress/coins/unlocks/options remain | Pending |
| Physical | Play offline, airplane mode, network changes, exit/reopen. No ad/shop requirement for play | Pending |
| Physical | Background mid-run, call/lockscreen interruption, foreground pause/resume; no hidden gameplay or countdown | Pending |
| Physical | Kill app mid-run/on result/after purchase acknowledgement; no corrupt save or duplicates | Pending |
| Xcode StoreKit simulation + physical | Each local product success, cancel, pending/Ask to Buy and interrupted purchase, resolve update at menu, repeated refresh/restore | Pending |
| Xcode StoreKit simulation + physical | Double tap, repeat callback, finish failure, relaunch without duplicate coin grant; verify exact balance | Pending |
| Xcode StoreKit simulation + physical | Decline/refund/revoke permanent purchase; restore legitimate entitlement, test refund policy; no stale ad-removal state | Pending |
| Sandbox, fresh test profile/device | Reinstall, cross-device entitled product, consumed vs unfinished coins; paid wallet recovery after backend approval | Blocked |
| Physical test ad | Revive earned then close, countdown 3-2-1, shield; cancel or failure gives no reward; repeat callback gives no extra coins | Pending |
| Physical test ad | Double coins, 30s magnet next Endless only, lost network/ad dismissal, no forced ad after purchase, cadence/limits | Pending |
| Physical/privacy | Reject consent and tracking; game still works; ad restrictions, privacy options, dismissal and no active play interruption | Pending |
| Simulator + physical | Small and large portrait devices, safe areas, tap targets, text sizing; map, shops, results, UI scroll | Pending |
| Physical Instruments | 15-30 minute run on older and newer iPhones: FPS/frame time, memory trend, battery/thermal, offline, audio | Pending |
| Physical | Audio interruptions/headphones/silent mode, haptic opt-out, resume, no overlapping sound | Pending |
| Xcode Archive | Correct Release scheme, version/build, distribution signing, embedded assets, no test symbols/IDs/wallet/debug menu, archive validation | Blocked |
| Sandbox/TestFlight | External/internal install, transaction environment separation, device recovery, no real money in test | Blocked |

### Granular founder-device sign-off (all remain open until individually evidenced)

Prior observed successes (not final-build sign-off): installation/launch, four local StoreKit products, rewarded and interstitial ads, ad-removal test purchase, sound restored, newer Endless feel, and centred pause UI. Earlier image showed the local transaction manager; no final-build balance/receipt evidence for cancellation or recovery. Do not reset or uninstall the founder's existing save as a shortcut.

| ID | Local Xcode/device test | Expected behavior | Status |
|---|---|---|---|
| P01 | Cancel purchase sheet on coin pack | No coins added, no successful transaction, UI recovers | PASS — founder reported successful cancellation on iPhone, 29 Dec 2026; exact balance, iOS version and native transaction log not supplied |
| P02 | Complete 500 and 2,500 coin purchases | Exact one-time credit, immediate balance, correct localized price | Prior success; retest |
| P03 | Interrupt purchase / complete after relaunch | Recover verified unfinished purchase, no loss/duplicate | Adapter simulation passed; next native test |
| P04 | Ask to Buy / pending and later approval/decline | Nothing credited while pending, exactly one grant if approved | Adapter simulation passed; native pending |
| P05 | Repeat/duplicate callback, repeated refresh and finish retry | Durable transaction dedup; no extra coins | Mock passed; native pending |
| P06 | Restore permanent purchases, repeat restore | Eligible no-ads and cosmetics restored; no consumable mint | Adapter simulation passed; native pending |
| P07 | Simulate refund/revocation | Remove affected permanent entitlement and reconcile consumable test behavior; no stale state | Permanent-entitlement mock passed; native and consumable reconciliation pending |
| P08 | Network change/disconnection during purchase | Recover safely; local StoreKit is not an internet-dependent live purchase; repeat with Apple Sandbox later | Adapter refresh failure/recovery simulation passed; device and Sandbox pending |
| P09 | Reinstall/cross-device, fresh test profile/backup only | Entitlements recover; no automatic consumable regrant; paid balance recovery is production architecture blocker | Blocked pending environment/design |
| A01 | Rewarded revive | Earn after completion and dismissal; one revive, visible 3-2-1, shield; no manual resume in uninterrupted flow | Mock passed; current device pending |
| A02 | Watch ad for 30-second magnet | Applies next Endless only, correct duration, no duplicate/stack | Mock passed; current device pending |
| A03 | Double coin reward | Exact bonus once, no fake physical coin/stat inflation | Mock passed; current device pending |
| A04 | Cancel ad / load or presentation failure / disconnect | No reward; no frozen controls or run lost unexpectedly | Mock passed; current device pending |
| A05 | Interstitial cadence | At least three eligible runs, each >=15s, >=120s between attempts; never active gameplay | Prior three-run success; full matrix pending |
| A06 | Remove ads entitlement | No forced ads, optional rewards remain; restore/revoke behavior | Prior success; full matrix pending |
| A07 | Decline consent, change privacy choice, decline tracking if applicable | Play accessible; ad requests only when allowed; no inappropriate ads | Mock consent gate passed; device pending |
| D01 | Install/update, cold launch, launch in airplane mode | Stable boot, same test save/settings, offline play; no compulsory shop/ad | Prior install success; full matrix pending |
| D02 | Save persistence and sudden termination | No corrupt save, double rewards or unintended lost progress | Pending |
| D03 | Notification/Control Centre, lock, switch apps, phone call and interrupted revive | Pause during loss of control; resume intentionally; timer freezes | UI approved + simulated events; full device matrix pending |
| D04 | Offline/online transition, poor connectivity | Normal play remains available and state remains valid | Pending |
| U01 | Smaller and larger iPhones, display/safe areas | No clipping, overlays overlap no controls, readable/tappable UI | Browser passed; device/simulator pending |
| U02 | Campaign, Locker, power-ups, challenges, shop and results | Functional navigation, affordability, unlocks/stars, no dead ends | Automated checks; physical sign-off pending |
| U03 | Accessibility and reduced motion, touch target sizes, contrast | Legible/spoken labels, usable navigation and motion option | Partial; device pending |
| F01 | Sustained 15–30 minute play and repeated mode/retry/ad transitions | No crash, hang, escalating memory or progressive slow-down | Pending |
| F02 | Instruments frame rate, frame time and memory | Record device-specific baseline and review spikes/leaks; no invented pass threshold | Pending |
| F03 | Battery, temperature, background CPU/activity | Record 15–30 minute measurement and investigate unexpected drain/thermal issues | Pending |
| F04 | Audio interruptions, headphones/Bluetooth, silent mode; haptics off | Recover cleanly, no overlapping or unwanted audio and respect settings | Prior sound success; full device matrix pending |
| R01 | Clean archive/native signing and final binary inspection | No test IDs, debug menus, cheats, private keys or fake-wallet routes | Blocked; current debug guard intentional |
| R02 | Actual Apple Sandbox + distribution/recovery tests | Distinct environment, trusted verification and lifecycle; no real charges in test | Blocked until configured and approved |

## Release priority / App Store checklist

- [ ] **Critical:** Paid-coin revenue model approved for isolated backend development (29 December). The [sandbox backend](payment-backend/README.md) has 33 passing local automated tests on the isolated refund-fix review branch, including 18 new regressions; see [refund security review](payment-backend/REFUND-SECURITY-REVIEW.md). The original defect is reproduced and fixed locally; independent review and genuine Apple verification remain pending. Deprecated jsrsasign remains a production release concern. Genuine Apple Sandbox, native integration, hosted production ledger, identity recovery, refund/reconciliation and independent review are still required; no real purchases before verified.
- [ ] **Critical:** Clean native release target, production signing and build guard review; remove test assets, debug controls, demo IDs and local purchase bridge. No live ads without founder approval.
- [ ] **High:** Resolve issue #13 via gameplay workflow, independent security review, full CI pass including browser/historical secret scan and no required checks bypassed.
- [ ] **High:** Device matrix, Xcode test/Sandbox purchase matrix, regression sign-off and archive checks.
- [ ] **High:** Privacy inventory of SDKs and backend, data minimisation, lawful consent (UK PECR/GDPR; EEA GDPR/ePrivacy as applicable), child-access assessment and applicable age controls (UK Children's Code, US COPPA if applicable). Non-personalised is not a substitute for consent. ATT required if tracking, do not track or restrict play when declined; verify actual SDK behaviour. Google UMP messages, privacy options and age-restricted treatment configuration pending; General ad rating alone is insufficient.
- [ ] **High:** Verify merged privacy manifest and required API reasons/signatures in archive. Capacitor and AdMob plugin manifests found in dependencies; Google binary manifests/signatures, resolved Swift lock and SDK data collection unverified. No unnecessary native permissions; inspect final binary.
- [ ] **High:** Draft then publish accurate privacy policy URL in app and App Store Connect, support page and monitored support email, retention/deletion and consent withdrawal/contact procedures. No existing published URLs verified. Terms/refund and consumer disclosures as appropriate. Accurate App Store privacy labels including SDKs, age questionnaire, ads and in-app purchase descriptions, accessible purchases/restore.
  - 29 December: initial iOS [privacy](release-drafts/privacy.html), [terms](release-drafts/terms.html) and [support](release-drafts/support.html) drafts created, with [publication gates](release-drafts/READINESS.md). No pages published or linked in-app; legal operator, monitored contact, retention and actual production practices remain unverified. This item remains open.
- [ ] **High:** Check ICO fee/registration applicability, controller identity/contact information, record data retention, processor arrangements, privacy rights/request handling and territorial requirements; verify business address and EU trader disclosure before launch.
- [ ] **High:** Commercial rights/provenance for art, fonts, sounds, music and libraries; verify licences and notices before sale.
- [ ] **High:** Price transparency/localized real-money amounts and clear optional ads/IAPs, no manipulative child-directed sales prompts; EU virtual currency rules if distributing there; review territories and trader requirements.
- [ ] **Medium:** Build/version number, bundle registration, Apple Developer membership, agreements/tax/banking if monetised, screenshots from actual release UI, description, category, metadata and review notes. Check Apple current submission requirements before uploading.
- [ ] **Medium:** Support/recovery plan and monitoring, backup/rollback, crash triage, moderation if future social features.
- [ ] **Low:** Final accessibility and text polish after real-device screenshots.
- [ ] **Explicit approval gate:** TestFlight upload/distribution plan; separate explicit approval for live monetisation and App Store submission.

## Reviewed official references
- Apple App Review https://developer.apple.com/app-store/review/guidelines/
- StoreKit verification https://developer.apple.com/documentation/storekit/transaction
- StoreKit updates https://developer.apple.com/documentation/storekit/transaction/updates
- Apple refunds https://developer.apple.com/documentation/storekit/handling-refund-notifications
- Apple SDK requirements https://developer.apple.com/support/third-party-SDK-requirements/
- Apple privacy https://developer.apple.com/help/app-store-connect/manage-app-information/manage-app-privacy/
- Google UMP https://developers.google.com/admob/ios/privacy
- Google SSV https://developers.google.com/admob/ios/ssv
- ICO advertising consent https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/how-do-the-rules-apply-to-online-advertising/
- ICO children's code https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/introduction-to-the-childrens-code/
- EU in-game currency https://commission.europa.eu/news-and-media/news/european-commission-hosts-stakeholders-talks-application-cpc-networks-key-principles-games-virtual-2025-06-03_en
- FTC COPPA https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions
- Supabase cost https://supabase.com/kb/faqs/platform/database-only-cost

Legal scope must be checked against actual launch markets and data/age practices; this is a release engineering checklist, not legal certification.

## PostgreSQL sandbox follow-up
- [x] Isolated transactional PostgreSQL ledger core and accompanying automated test scenarios implemented; see [scope and release gates](IOS-POSTGRES-SERVICE.md).
- [ ] **High:** independently verify the PostgreSQL branch and CI, complete production HTTP integration with trusted verification, authorized data migration, production database access controls, real Apple Sandbox and native testing.
- [x] Abrupt PostgreSQL sandbox restart rehearsal passed on standalone 16.16: committed balances retained, uncommitted refund rolled back, replay reconciled once. CI repeat added; independent verification still pending.
- [ ] **High:** PostgreSQL encrypted backup/restore and disaster recovery, load testing, reconciliation and refund review procedures. No live activation.

## Operations follow-up (30 December 2026)
- [x] Sandbox restricted database role, internal reconciliation, authenticated-encryption backup/restore rehearsal, bounded concurrent workload and expired temporary authentication cleanup; see [scope and outstanding gates](IOS-PAYMENT-OPERATIONS.md).
- [ ] **High:** independent review, production-role provisioning, long-running load tests, encrypted backup scheduling/key custody/retention/restore drills, external Apple financial reconciliation, real deletion/revocation and consumer/retention policy.
- [ ] **High:** do not claim account deletion compliance or actual Apple transaction verification from synthetic local fixtures. Confirm native app compile, physical device and App Store compliance before release.

## Genuine Apple Sandbox startup follow-up (30 December 2026)
- [x] Dedicated local sandbox PostgreSQL provisioning and restricted direct runtime login rehearsed. Official verifier startup is explicit and loopback only; missing Apple roots refused. See [operator steps and outstanding gates](IOS-APPLE-SANDBOX-START.md).
- [ ] **High:** account-holder confirms Apple Developer / App Store Connect access, verifies app and Sandbox product metadata, then native simulator compile and genuine Apple signed receipt exercise. No real payments, TestFlight or App Store submission approved.
