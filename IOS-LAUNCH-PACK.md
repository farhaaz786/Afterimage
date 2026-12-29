# Nova Streak iOS launch pack — working draft, not submitted

29 December 2026. No public listing, TestFlight, live payments or live ads authorised.

## Repository evidence
- Production main 5b2025f738c7b0dca9c1912d09bcdd212d18e4b8, included in iOS ancestor history. iOS checkpoint 1f3af058a479c686fad6c84b98284c1cd3cec398 at start of this review; GitHub iOS test safety and quality both passed for that checkpoint. Issue #13 remains open with main gameplay workflow: menu-only power purchases and durable campaign-finish handling (source concern; real-device loss not established).
- Locally reran 65 Node tests (including eleven new tests: seven offline ledger-model plus four release inventory groups), test asset build, CSP, cache version, offline/outage/update cache test and npm audit: zero known npm vulnerabilities reported. New commit CI requires separate verification. No native compile, simulator, Instruments or physical pass inferred.
- iOS local project requires iOS 15; StoreKit test bridge only registers on iOS 16+. Decide/support-test minimum iOS for eventual monetised release; don't advertise paid capabilities on incompatible devices. Xcode 26/iOS 26 SDK or newer required for uploads currently; Apple announces iOS 27 SDK and minimum iOS 15 target from April 2027. Recheck just before submission.
- Native Info.plist uses Google demo identifier, no tracking-purpose description or broad ATS override; local Swift package manifest declares GMA 13.11.0 and UMP 3.1.x, but resolved Swift dependencies/binary signatures/merged archive manifests unknown. Capacitor and AdMob package manifests present. Debug scheme explicitly excludes archiving and Swift Release compile guard intentionally blocks distribution. Keep guards in place until separate approved release target.
- Paid-wallet model is isolated test code; no servers, production config or real-money keys. See IOS-PAYMENT-ARCHITECTURE.md.
- Draft policies and support pages are excluded from packaged assets. Individual developer/trading name and dedicated support email supplied by founder privately; proposed virtual address not yet confirmed or purchased. Do not commit private contact details, publish policies, or infer address registration. Verify public contact/address, Apple membership, support inbox delivery, ICO fee assessment and applicable legal disclosures, then obtain explicit publication approval.

## Asset inventory and rights verification (open)
| Asset | Source evidence | Rights status |
|---|---|---|
| Canvas game art, characters, trails, maps, backgrounds, UI icons | index.html / compact-ui.js / iOS adapter code draws assets | Confirm authorship and provenance; do not infer commercial rights from existence |
| App icon PNGs and native 1024px icon | Local PNG headers inspected; correct sizes, RGB/no alpha; sha256 below | Confirm creation source/licence and name/logo clearance |
| Audio embedded in audio-assets.js | Source comment describes original and founder-selected/generated sounds; coin, success, impact, click, boost, music, boost/magnet/shield/rush activation, record and rank celebration | Obtain source/licence evidence for all 12 cues, particularly selected music; no external fetch/reconstruction, no rights certification |
| Text and font | Primary CSS uses Arial/sans-serif; no separate font files in build allowlist | Confirm all text and no separately bundled third-party assets |
| npm dependencies | Direct Capacitor packages and community AdMob MIT; lock metadata lists MIT (77), BlueOak-1.0.0 (8), ISC (10), Unlicense (2), Apache-2.0 (3), 0BSD (1) | Review actual licences/notices including native transitive SDKs before release; lock metadata not a legal sign-off |
05b5a7c4146fe6c5606b00cf838ade3a645417c5a279253cf47e408e18ccf8ec  app-icon.png
284f3ae14fb030a11061f626e150acae447a3dd28a77eea20043aee590cac964  app-icon-192.png
4aa1e31ee3b839aeae37e9c60d429a590b90716a8e4f02ba7ea275ed1faf84de  app-icon-512.png
69bb572e70495e0143e9d4e5839b598d09e1f22d31eccd1a0dea617226a488a1  audio-assets.js

## App Store listing draft (do not publish)
- Name: Nova Streak
- Subtitle: Dodge. Collect. Survive.
- Category: Games / Arcade (confirm final category options).
- Description: Weave through hazards, collect coins and chase your high score in Endless. Explore 75 campaign stages, earn stars and unlock new characters, trails and power-ups. Improve your run and challenge your friends with a shared score. Final screenshots/features/claims must match the actual submitted build. No unsupported offline purchase, ad-free, tracking, privacy or availability claims.
- Keywords draft: arcade,runner,dodge,survival,space,highscore,challenge,neon,reflex
- Support and privacy URLs: drafts only, not public; verify after publication. Include accurate purchase and advertising disclosures only for real release features. Use standard Apple licence unless a reviewed custom EULA is needed.
- Screenshot plan: real release UI (no test text or fake purchases): Endless, campaign map, locker/power-ups, actual gameplay, result. Capture on Apple-required device sizes; verify safe areas. No mock screenshots submitted.
- Age questionnaire: source shows arcade hazards/collision, virtual coins, challenges/sharing and optional tests for ads/purchases; review actual severity, all content, mature/violent imagery, gambling/social/chat/web access, ads and monetisation using the current questionnaire. Do not assign a rating or classify as Kids Category by guesswork. Assess likelihood of child access irrespective of marketing audience.
- Privacy label worksheet: local gameplay progress/settings not necessarily developer-collected; actual SDK/transfers/diagnostics and support messages need verified mapping. Google SDK may collect IP/coarse location, diagnostics, identifiers, ad data, interactions; verify final config and linked/tracking status. Future payment ledger would add purchase records/account identifier and support data. Do not submit labels until final architecture and binary verified.

## Consolidated owner-required session (do not reset your existing progress)
Use the current founder Debug scheme; build from iOS branch after confirming local Xcode files/backup. Collect actual evidence rather than treating prior success or mocks as a fresh-device pass. Detailed expected results A01–A07, P01–P09, D01–D04, U01–U03, F01–F04, R01–R02 are in IOS-RELEASE-READINESS.md. Run local purchase cancellation/pending/interrupted/restore/refund and repeated credit tests with Xcode transaction manager; use separate profile for destructive tests. Verify ad completion/cancellation, 30s magnet, no forced ads and privacy choices. Test airplane mode/backgrounding/notification centre/audio, save/relaunch, screen sizes. Use Instruments on actual iPhone for 15–30 minute frame, memory, thermal/battery sessions. Reinstallation and actual Sandbox tests await appropriate isolated environment. Never mark physically passed without record.
- Record Xcode version, actual iOS/device model and commit, no private serial numbers, provisioning data or local addresses committed. Use exact build and expected/observed status; attach only redacted screenshots/logs to private QA record.
- Separate release archive work stays blocked until approval of release design, payment architecture, privacy and audience, and appropriate account/test arrangements. Confirm SDK and signing, then verify real archive has no local test wallet, demo ad IDs, debug menus, developer credentials or accidental permissions. Do not remove Debug guard from founder branch.
- After gates, seek explicit approval for TestFlight upload, then live monetisation and App Store submission separately. TestFlight itself is not a substitute for completing security and compliance.

## References
- https://developer.apple.com/support/upcoming-requirements/
- https://developer.apple.com/app-store/submitting/
- https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating/
- https://developer.apple.com/app-store/app-privacy-details/
- https://developer.apple.com/support/third-party-SDK-requirements/
- https://developer.apple.com/app-store/review/guidelines/
- https://ico.org.uk/for-organisations/data-protection-fee/
