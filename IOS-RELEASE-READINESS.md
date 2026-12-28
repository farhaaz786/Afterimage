# Nova Streak: iOS security and release gates (28 December 2026)

Status: **founder-only Debug, NOT cleared for TestFlight or App Store.** No live ad IDs, production IAPs, subscriptions, backend provisioning, payments or submission authorized. Preserve the verified working test build.

## Version and scope

Production inspected at `5b2025f738c7b0dca9c1912d09bcdd212d18e4b8` (PR #12); initial native packaging at `ffd2fda9233fcdf75f6f24476ae461590cf0afec`; monetisation baseline `cf1eca7084d9905a8311afeffe9959aa0bebda4a`. Merge production into monetisation branch; retain iOS-specific UI and radial magnet. Production compact-ui.js is bundled for clean builds; the founder test overlay replaces rather than duplicates it. The release-blocking Swift #error is deliberate. No main changes. Independent gameplay handoff: https://github.com/farhaaz786/Afterimage/issues/13.

## Evidence and gaps

- 34 Node tests passed locally; CSP and cache fingerprint checks and offline VM test passed; npm audit (online) reported zero known npm vulnerabilities. Selected changed/native configuration files scanned with repository credential patterns: zero hits; full Git-history scan and browser suite require CI. Native compilation, real SDK binaries and signatures, simulator, device and Apple distribution checks remain unverified.
- Local StoreKit: explicit Xcode environment, allowlisted local-only IDs, verified transaction objects, cancel/pending response, current nonconsumable entitlements and unfinished transactions, checksummed wallet saves and same-record ID dedup, finish after recorded delivery. Added transaction update listener: verified refresh hint only, no grant or finish from event; menu refresh only. Native compilation/behaviour not yet verified. Finished consumables cannot be restored as unspent balances from the local ledger; local test currency may be lost after uninstall and is not authoritative. Refunds require trusted reconciliation. Test progress must never migrate to production wallet.
- Test ads: Google's demo IDs only, consent gate, non-personalised requests, no automatic ads during play, optional reward one per run, interstitial policy (3 eligible runs, each >=15s, 120s in-session cooldown; disabled by default; no forced ads entitlement disables them). Reward must now await both native earned callback and dismissal. Callback is NOT cryptographic server-side verification. Direct developer test button is founder-only. On a local transaction update interstitial testing is disabled conservatively; re-enable after refresh if testing.
- Clean packaged JS excludes simulated purchase wallet and trial grants. Source test UI and private keys must never ship in release. Existing native scheme explicitly disallows archiving and Swift prevents Release build. Release project must be independently constructed/verified; a clean HTML bundle alone is not a distributable native release.
- Gameplay: tests directly exercise locked stages, stars, power price/stock, stale upgrades, first-clear rewards, purchase save rollback. Menu-state guard and durable result presentation concerns referred to primary workflow; do not independently edit shared gameplay. Local checksum/backup is corruption detection, not anti-tamper or financial trust.

## Critical production payments gate

Choose business design BEFORE building a paid wallet. Recommended: start non-consumable no-ads and cosmetics using verified StoreKit 2 entitlements (native, restore/updates/revocation handling; no local claimed Boolean as authority). Defer paid coins unless backend approved. Alternatives: all paid coins + earned coins in server-authoritative ledger; offline earned progress remains provisional and cannot mint trusted paid currency. Authenticated recovery identity (account or recoverable pseudonymous identifier, user deletion and privacy), appAccountToken binding, unique transaction ID + immutable events, verify Apple JWS server-side (bundle ID, environment, product, transaction and account), atomic database credit and receipt insert, idempotent retry; finish only after durable acknowledgement. Use Notifications V2 refunds/revocations, reconciliation/history for outages, no automatic re-grant of spent coin packs, transparent refund/negative-balance handling with support. Secret signing keys stay backend only; sandbox and production separated. For economy-affecting ads, use signed Google SSV callbacks and unique reward IDs with per-player/run binding and replay defense. No server provisioning authorized. Supabase example free prototype then $25/month Pro database baseline before usage, taxes, backups/monitoring and operational expenses; no promise of fixed cost. No backend currently.

## Physical and simulated tests — record device, build, time, result and notes
No rows are marked passed on this new build. Prior founder reports cover installation, basic gameplay, haptics, sound, local shop purchases, test rewarded/interstitials and no-forced-ads. Do not erase the founder's actual progress to test recovery; use separate test device/profile/backup.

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

## Release priority / App Store checklist

- [ ] **Critical:** Approved revenue model and production payment ledger/restore/refund/reconciliation; no real purchases before verified.
- [ ] **Critical:** Clean native release target, production signing and build guard review; remove test assets, debug controls, demo IDs and local purchase bridge. No live ads without founder approval.
- [ ] **High:** Resolve issue #13 via gameplay workflow, independent security review, full CI pass including browser/historical secret scan and no required checks bypassed.
- [ ] **High:** Device matrix, Xcode test/Sandbox purchase matrix, regression sign-off and archive checks.
- [ ] **High:** Privacy inventory of SDKs and backend, data minimisation, lawful consent (UK PECR/GDPR; EEA GDPR/ePrivacy as applicable), child-access assessment and applicable age controls (UK Children's Code, US COPPA if applicable). Non-personalised is not a substitute for consent. ATT required if tracking, do not track or restrict play when declined; verify actual SDK behaviour. Google UMP messages, privacy options and age-restricted treatment configuration pending; General ad rating alone is insufficient.
- [ ] **High:** Verify merged privacy manifest and required API reasons/signatures in archive. Capacitor and AdMob plugin manifests found in dependencies; Google binary manifests/signatures, resolved Swift lock and SDK data collection unverified. No unnecessary native permissions; inspect final binary.
- [ ] **High:** Draft then publish accurate privacy policy URL in app and App Store Connect, support page and monitored support email, retention/deletion and consent withdrawal/contact procedures. No existing published URLs verified. Terms/refund and consumer disclosures as appropriate. Accurate App Store privacy labels including SDKs, age questionnaire, ads and in-app purchase descriptions, accessible purchases/restore.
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
