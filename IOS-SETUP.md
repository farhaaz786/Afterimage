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
