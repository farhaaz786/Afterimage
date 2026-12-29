# iOS advertising privacy — release gate (29 December 2026)

**Founder test only. No production ad identifiers, live requests, external distribution or release approval.** This plan is not legal or privacy certification.

## Verified by source review and mocks
- The installed Capacitor AdMob 8.5.1 bridge (ConsentExecutor.swift) returns an explicit UMP consent status, canRequestAds, and privacy-options requirement status. Both test ad types now require a resolved status (OBTAINED or NOT_REQUIRED) AND the SDK's explicit permission flag; missing, unknown, unresolved or contradictory responses fail closed. This is intentionally stricter than allowing a cached permission while consent is unresolved. OBTAINED does not mean a user agreed to personalized ads.
- Failed refresh or consent form does not start a new ad. Privacy options remain available during a blocked ad state; every later ad attempt rechecks consent. Mocks cover these cases, including SDK already initialized. Device verification remains open.
- Native app identifier and reward/interstitial unit IDs are Google test IDs. Test interstitial passes isTesting:false solely to avoid the plugin substituting a different platform's demo ID; the explicit Google iOS demo ID is checked. No production unit is present. The existing build guards remain intact. 
- Ads request non-personalised treatment and General content rating. Neither setting establishes legal consent, tracking compliance or child-appropriate advertising.
- Existing native SDK package code exposes legacy age-related flags; the UMP under-age flag is separate from ad request treatment. Resolve SDK versions and current native API on the Mac before any production configuration. No age is inferred or collected by this patch.
- Info.plist has no NSUserTrackingUsageDescription. No tracking authorization flow is established by this test harness. Do not add ATT merely to request more data; verify that the eventual SDK/configuration does not track, or implement ATT where required before tracking. UMP permission is not ATT permission.
- Test rewarded ads await the native reward and dismissal; run-scoped dedup protects test rewards. This is not server-side proof for economically valuable production currency.

## Required production actions (all open)
| Priority | Action | Evidence required |
|---|---|---|
| Critical | Keep live ads off until release configuration and explicit approval; isolate production from test builds | Release archive inspection, build guard tests, reviewed configuration |
| High | Complete child-access assessment and age-rating responses; high privacy by default; no inappropriate placements or behavioural advertising to children | Document audience/age decision and applicable UK Children's Code, COPPA and regional requirements; verify UMP/ad-request age configuration separately; if age treatment cannot be reliably applied, keep ads disabled |
| High | Configure Google Privacy & messaging for actual territories; consent update at launch, present required message, no ad SDK initialization/request until applicable legal and SDK gates met; no forced play consent | Production UMP message configuration and consent test matrix; reject/withdraw options independently checked |
| High | Decide privacy-preserving non-tracking ad design; independently verify SDK network behavior; if tracking applies, require ATT authorization before it and do not degrade normal play on refusal | Resolved SDK config, privacy report and real-device evidence; no IDFA workaround |
| High | Inspect resolved Google SDK and all dependencies, merged privacy manifests, signatures, required reason API declarations, and actual data flows | Xcode archive, manifest report, dependency/version and network review |
| High | Publish accurate privacy/support URLs after founder approval; declare data collected by all SDKs (including advertising/diagnostics/device IDs where applicable), purposes, linking/tracking accurately | Actual App Store Connect labels versus final archive, not a generic template |
| High | Confirm legal basis/consent, data retention and transfers, withdrawal, minors, regional requirements; no live advertising until reviewed | Approved documentation and actual privacy flow, controller contact and applicable legal review |
| High | For rewards affecting a valuable paid wallet, evaluate verified signed Google server-side rewards and idempotent ledger before integration | Approved trusted architecture, callback validation, replay and account/run binding tests |
| High | Verify ads never interrupt gameplay, respect cadence, remove-ads entitlement, cancellation/failure, dismissal, age restrictions, and no reward duplicates | Real-device results and sandbox/production-like test configuration without live traffic |

## Consent/device matrix (not passed)
Record device/iOS/build, consent context, ad and privacy behavior, result, any network/SDK evidence. Use provider-approved test geography/device tools only; never request production ads during development.
- Fresh install: consent required; decline all applicable nonessential processing; ordinary play and offline progress still work; no disallowed SDK traffic.
- Allow appropriate choices; test ad only when allowed; cancel reward gives nothing; complete once gives one reward.
- Change privacy choice in Settings; next ad request honors updated decision; restart and verify retention/refresh; revocation works.
- Offline, consent request/form failure, no form or unknown/unresolved state: fail closed, return to gameplay/menu without requiring ad.
- ATT denied/restricted/not determined if applicable: no tracking, normal play remains usable; test age-specific configuration without asking for unnecessary DOB.
- Test under-age/unknown-age cases according to approved audience approach; verify no disallowed ads or data processing.
- Verify production privacy entry point visibility and accessibility according to actual UMP requirement status, and app privacy policy link.
- Do not clear founder's actual progress or bypass Apple distribution safeguards.

## Sources
- Google UMP iOS https://developers.google.com/admob/ios/privacy
- Google UMP EEA/UK consent and age treatment https://developers.google.com/admob/ios/privacy/gdpr
- Google request configuration https://developers.google.com/admob/ios/api/reference/Classes/GADRequestConfiguration
- Google SDK data disclosure https://developers.google.com/admob/ios/privacy/data-disclosure
- Apple privacy and tracking https://developer.apple.com/app-store/user-privacy-and-data-use/
- Apple third-party SDK requirements https://developer.apple.com/support/third-party-SDK-requirements/
- ICO advertising and storage/access guidance https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/how-do-the-rules-apply-to-online-advertising/
- ICO Children's Code https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/
