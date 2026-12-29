# Launch documents — approval gates

These files are draft documentation only, on a **public repository development branch**. Do not publish, link from the app, or merge into GitHub Pages. The noindex directive is not access control. Do not commit private addresses, credentials, or unapproved contact details. The app build uses an explicit eight-asset allowlist; the ad-test build adds one test script, not these pages.

## Evidence and open items
- Local persistence: index.html uses localStorage for settings, best and backup, wallet and backup; scripts/build-web.mjs separates the test profile and test transaction IDs. No trusted production paid ledger approved. Confirm all production data destinations, telemetry, server retention, recovery and deletion before claiming any of them work.
- Sharing: index.html provides share/copy functionality for friend challenge links and scores. Check final native share destinations and content; no claim of anonymity across third parties.
- Purchases: current Xcode-only verified test flow is not evidence for production verification or recovery. Define transaction/account mapping and data retention, refunds, replacement-device recovery and support handling before real currency sales.
- Ads: Google Mobile Ads SDK test integration, no live ads approved. Verify resolved SDK version, manifest, signature, actual data flow, SDK/mediation partners, consent, ATT where applicable, age treatment and regional configuration on selected release build. Google’s disclosure is a starting point rather than the actual app privacy label.
- Confirm legal operator/controller, monitored email, lawful public business/contact address where required, recipient list, retention, transfers and safeguards, legal bases, rights workflow, ICO fee applicability and child-access assessment. Verify EU trader disclosure and any relevant market obligations before selecting territories.
- Confirm whether the Apple standard EULA plus supplemental terms is suitable, review consumer protections and currency terms. No expiry for purchased credits; do not promise recovery until ledger verified.
- Replace all placeholders, draft/testing language and unverified future features with accurate release-specific text. Read legal advice where needed. Obtain founder approval before publishing HTTPS URLs; verify pages from an unauthenticated device, ensure in-app privacy access and support route work, and match App Store Connect privacy labels and age rating. No TestFlight or live ads/payments/submission approved by this change.
- This is an iOS policy draft; the live web game requires its own verified policy scope and hosting disclosure. No web edits authorized.

## Authoritative references
- Apple App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- Apple standard EULA: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
- Apple App Privacy: https://developer.apple.com/app-store/app-privacy-details/
- Google Mobile Ads SDK disclosure: https://developers.google.com/admob/ios/privacy/data-disclosure
- ICO transparency guidance: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/individual-rights/right-to-be-informed/
- ICO Children's Code: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/
