# Nova Streak — initial iOS development build

This branch is a native Capacitor 8.7.2 project based on the main game snapshot
at fbc6b3e0dc876a6888e799a6db10fc84f3160e4e. No existing game files were edited.
The Xcode target uses the provisional bundle ID com.farhaaz.novastreak.
Do not register that identifier or pay for membership until the owner approves.

## On the Mac

1. Check About This Mac. Use Xcode 26 or newer (verify the latest compatible
   version and Apple submission requirements before distribution).
2. Install Node.js 22 LTS or later, Xcode, and the Xcode command-line tools.
   Open Xcode once and complete its required setup. Sign in with your own Apple
   Account in Xcode > Settings > Accounts only when ready to sign.
3. In Terminal, run:

   ```sh
   git clone -b dev/nova-streak-ios-packaging https://github.com/farhaaz786/Afterimage.git nova-streak-ios
   cd nova-streak-ios
   npm ci
   npm test
   npm run ios:init
   npm run ios:open
   ```

4. In Xcode choose App target > Signing & Capabilities > Automatically manage
   signing > your own Personal Team. Choose an iPhone simulator first, then your
   plugged-in iPhone. Build/run with the play button.
   If Xcode asks for a signing change or developer registration, pause and ask.
5. To re-bundle game files after later changes: npm run ios:sync, then rebuild.

## Scope of this first build

- Offline assets are packaged locally, not loaded from GitHub Pages.
- The original icon is installed; initial iPhone-only portrait target, dark
  launch screen, no additional advertising or data-collection plugins.
- Existing JavaScript, CSS, save keys and audio files are preserved byte-for-byte.
  Website saves will not automatically migrate into the native app sandbox.
- Native compilation, safe-area layout, persistent saves, audio and touch
  interaction must be verified on the Mac and real iPhone.
- No ads, purchases, Game Center, tracking, analytics or crash reporting yet.
- Required privacy manifests, API usage reasons, SDK signatures and other
  compliance statements must be verified before any App Store submission.
- Do not merge into main, publish, spend money or submit without approval.

## Native haptics update

The pinned Capacitor Haptics 8.0.3 plugin activates the existing in-game haptic setting. On the Mac, stop the current run in Xcode, then run from the existing clone:

```sh
git pull --ff-only
npm ci
npm test
npm run ios:sync
```

Rebuild on the iPhone. Test a collision, near miss, power-up, and level finish. Turn Haptic Feedback off in Settings and confirm no feedback. Test backgrounding and offline save retention again. Native compilation and physical haptic feedback remain pending until verified. No gameplay, save format, or audio changes.

## Founder-only AdMob demo branch

This branch is for direct Xcode debug testing by the adult owner only. It adds pinned Capacitor Community AdMob 8.5.1, Google's sample app and rewarded ad unit IDs, and a local Settings test button. No ads initialize automatically, no tracking permission is requested, non-personalised demo requests require UMP to allow ad requests, and reward results cannot modify the game economy. If UMP fails or refuses, the test stops; do not bypass it. A sample app may not have the necessary UMP configuration. The release build is intentionally blocked by a Swift compile guard. Do not upload to TestFlight or distribute this build. Final SDK privacy manifests, consent requirements, data collection disclosures and security review remain outstanding.

On the Mac, stop Xcode and run from the existing clone:

```sh
git fetch origin
git switch --track origin/dev/nova-streak-ios-admob-test
npm ci
npm test
npm run ios:sync
```

Run on the founder's iPhone using Debug. Open the main menu Settings, tap Watch test advert only if comfortable with Google processing device/diagnostic data for this test, and verify a completion or cancellation result. The existing haptics build remains on dev/nova-streak-ios-packaging. No real money or coins are involved.


## Founder-only rewarded gameplay tests

This update supersedes the Settings-only reward restriction above. It uses a separate test save namespace, starting with fresh progress, so demo coins and revives cannot change the normal wallet. The original game source and production packaging remain unchanged. No actual money or live ad units are used.

- Endless collision: one optional test revive per run, preserving earned coins and score, clearing nearby hazards and granting a three-second shield; explicit Resume after the ad. END RUN finalises once.
- Endless results: if coins were earned, an optional demo ad grants that many bonus coins to the test wallet only, once per run. No bonus XP or physical-coin credit.
- Cancellation/failure never grants a reward; duplicate/stale requests rejected; failed wallet saves can be retried without a second ad.
- Run `git pull --ff-only && npm test && npm run ios:sync` on the existing ad-test branch, then rebuild in Xcode Debug. Do not distribute. Unit tests and asset sync passed; native gameplay reward verification and privacy/SDK deprecation review are still required.


## Founder-only full monetisation test

The preceding rewarded flows remain. New features are limited to the founder's isolated Debug build. Main/game assets are unchanged.

- Optional starting shield, 5 seconds, for next Endless run; selected coin-priced character or trail trial, one next Endless run, not an achievement exclusive or permanent unlock. One queued trial at a time, in memory only; no campaign benefit. No automatic gameplay behind an advert.
- Interstitials disabled by default; Settings opt-in requires successful local StoreKit entitlement refresh. Demo interstitial only after at least 3 eligible Endless results of at least 15 seconds, with a 120-second cooldown and no interstitial on the same run as a rewarded benefit. On dismissal tap Try Again again. Ads remain optional in this founder test. Purchase removal disables interstitials, not rewarded ads.
- Settings includes UMP advertising privacy options. Google test identifiers, non-personalised requests, consent gate and General content rating remain. These are not evidence of production compliance.
- Local StoreKit test shop in Settings: 500 and 2,500 test coins, permanent Remove Forced Ads and Black Diamond/Cosmic Glitter premium set. Prices in Xcode configuration are provisional test values only, not approved launch prices. Native bridge accepts only verified Xcode local transactions for explicit unregistered test product IDs. Coin credits and transaction IDs share an atomic test-wallet record, and finish happens after delivery. Permanent entitlements come from StoreKit, with manual restore and refresh. Premium equip is session-only; purchase ownership is restored through StoreKit.
- Stop Xcode, pull the branch, run npm test and npm run ios:sync, reopen Xcode, select the Nova-Local-Test scheme and verify Edit Scheme > Run > Options > StoreKit Configuration is NovaTest.storekit, not None or a synced App Store configuration. Run > Arguments must contain enabled NOVA_LOCAL_STOREKIT=1. Do not proceed with a purchase if local configuration cannot be verified or Apple requests real payment. Do not register these identifiers. Do not use TestFlight for this debug branch.
- On device, verify shield expires, one-run skin/trail then normal appearance, cancellation, campaign unaffected, three eligible runs and interstitial dismissal, store product list, purchase cancellation, coin amount and replay after restart, no-ads suppression, premium equip, restore, pending/failure, refund/revocation in Xcode Manage Transactions. An interrupted unfinished transaction can be retried via Refresh Local Test Store. Consumable refunds/reinstallation and cross-device recovery require production ledger design; no automatic refund clawback is implemented.
- 17 Node tests and native asset sync passed. Native Swift/Xcode compilation, local config recognition, full UI/device test and payment sheet are unverified on the Linux development environment. Prior five SDK deprecation warnings, ad reporting, applicable child privacy/age assessment, ATT applicability, UMP settings and tracking/data disclosures, required manifests/signatures, actual ad dismissal and review compliance remain release blockers. Do not enable production ads or purchases.

Official requirements reviewed 2026-12-28: Apple App Review Guidelines (2.5.18, 3.1.1, 1.3), StoreKit Testing in Xcode, Apple User Privacy and Data Use; Google iOS rewarded/interstitial demo ads and UMP; ICO PECR storage/access technologies and Children's Code; FTC COPPA FAQ. Production compliance is not signed off.


## Illustrated Shops tab

The local StoreKit purchase UI is now in the fourth Locker tab, Shops, next to Power-ups (not in Settings). The founder-only Settings ad/privacy controls remain. Products load on entry; coin stacks and original cosmetic previews use local canvas art, and the product cards display StoreKit's actual localized test prices. Restore/refresh and the premium equip control remain available. No product IDs, transaction handling, native configuration, wallet format or source game changed. The owner reported all four local products and restoration working on the previous build; the new UI requires a device check. 18 automated tests and Capacitor sync passed. On the Mac, stop, run git pull --ff-only && npm test && npm run ios:sync, then Run using the same configured Nova-Local-Test scheme. Confirm wallet, owned status, navigation and display at the device's actual width. No live products or release distribution.


## Compact mobile UI founder preview

Presentation-only changes in the native test harness after the owner's iPhone feedback. Five 15-stage campaign maps with connected numbered nodes, stars, locks, boss markers, and selected-stage play/optional star goals; existing stage unlock/purchase actions and balances unchanged. Power-ups now use compact item/upgrade tabs and one coin action per card. Home menu has compact navigation; run results put Home first, show score/coins/XP, preserve replay/next level and optional ad rewards, and collapse share controls and stats into Run details. The revive prompt is concise with explicit optional ad reward and decline. Settings retains test privacy controls and store has separate Shops tab. No game source or level mechanics, coin pricing, StoreKit bridge, save schema, or production deployment changes. 19 automated tests and Capacitor sync passed. The owner must verify map navigation, locked stages, purchases and upgrades, compact results, share controls, and reward behavior on the iPhone; visual fit not certified in Linux. This UX preview is not merged into the web/production branch.

## Current iOS test branch (28 December 2026)

The original setup above describes the initial packaging snapshot. The current founder-only branch is `dev/nova-streak-ios-admob-test`. It includes demo advertising and local Xcode StoreKit; it is intentionally NOT distributable. See [IOS-RELEASE-READINESS.md](IOS-RELEASE-READINESS.md) for the current gates and test matrix. Existing local signing and scheme settings should be preserved. Do not reset the test wallet or switch branches without a backup. Rebuild using `npm test && npm run ios:sync && npm run ios:open`, then select Nova-Local-Test and the physical iPhone. Production monetisation is not authorized.
