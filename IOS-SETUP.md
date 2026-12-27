# Nova Streak — initial iOS development build

This branch is a native Capacitor 8.7.2 project based on the main game snapshot
at 3948e27fefcf1d6ba43c701fef7b0fe531635843. No existing game files were edited.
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
