# Genuine Apple Sandbox first integration gate — 30 December 2026

This is the local next step, not a production deployment or a completed Apple transaction. No Apple account, paid hosting, real payments, live ads, main branch or native game files changed. The dedicated PostgreSQL runtime uses the existing reviewed accounting core and the official Apple Server Library with online certificate validity checks; no synthetic verifier can be selected via its startup configuration. It binds only to 127.0.0.1. The existing simulator-only native experiment can communicate with the same HTTP paths at port 8787. No physical-device remote API yet.

## Account-holder preflight
1. Verify active Apple Developer Program membership and access to App Store Connect (https://appstoreconnect.apple.com/).
2. Verify the Nova Streak app record and exact bundle identifier `com.farhaaz.novastreak`. Do not create duplicate app records or change the installed founder build. Verify necessary agreements and account roles. No production submission.
3. Setup two consumable sandbox-design product records using the exact identifiers `com.farhaaz.novastreak.sandbox.coins500` and `com.farhaaz.novastreak.sandbox.coins2500` only after confirming the catalog and account. They are not registered yet to our knowledge, and test-only IDs are not a final production catalog. Apple sandbox requires actual product metadata; do not submit them for review or activate real sales. Prices shown in Sandbox are not real charges.
4. Create a designated Sandbox Apple Account under Users and Access > Sandbox. Keep its credentials private. Obtain official PKI root certificates from https://www.apple.com/certificateauthority/; the backend rejects unapproved fingerprints or invalid dates. Don't share credentials or keys in chat.
5. On Mac, compile the opted-in simulator-only scheme and disable Xcode local StoreKit configuration for genuine Sandbox; confirm StoreKit reports Sandbox and never Xcode/LocalTesting. Simulator availability for the particular Apple environment may vary; physical-device integration remains gated. Run the test server only on the same Mac; a physical iPhone cannot connect to Mac loopback.

## Dedicated database and startup, local Mac only
The operator needs Node 24+, installed package dependencies (including development-only PostgreSQL driver for this local rehearsal) and PostgreSQL 16 or compatible tested version. Provision an isolated database with two distinct credentials of at least 24 characters, via a trusted local administrator using interactive password prompts. Example SQL to be run only in a new local cluster or dedicated environment after verifying names don't already exist:

```sql
CREATE ROLE nova_sandbox_owner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
CREATE ROLE nova_sandbox_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
-- In psql, use \password nova_sandbox_owner and \password nova_sandbox_runtime interactively.
CREATE DATABASE nova_payment_sandbox OWNER nova_sandbox_owner;
```

Set these through private shell/environment configuration, not in Git or shell history: NOVA_BACKEND_MODE=sandbox-postgres-local, NOVA_BACKEND_ENV=Sandbox, NOVA_SANDBOX_PG_PORT (default 5432), NOVA_SANDBOX_PORT (default 8787), NOVA_SANDBOX_PG_PASSWORD (runtime role), NOVA_SANDBOX_PG_OWNER and NOVA_SANDBOX_PG_OWNER_PASSWORD (separate owner, only provisioning); NOVA_SANDBOX_APPLE_ROOTS (comma-separated official local root files). Do not set fixture environment flags or NODE_ENV=production. From payment-backend, npm ci --ignore-scripts; run the following in order:
- `node postgres-service/provision-sandbox.mjs` once, refuses existing schema. Clear owner credentials afterwards.
- `node postgres-service/sandbox-account.mjs /unique/private/sandbox-account.json` (substitute a private directory, file created exclusive with private permissions; store securely and don't paste token anywhere public).
- `node postgres-service/start-sandbox.mjs` runs on Mac loopback, validates official roots and direct restricted login. No public URL; do not port-forward or expose it. If any prerequisite fails, stop, don't weaken guards.
- Start the native simulator experiment and use its private operator credential input; do not change normal founder scheme. Complete purchase, retry, cancel, pending, interruption, duplicate and refund tests with actual Apple Sandbox signed receipts, not local StoreKit fixtures. Log only sanitized outcomes and balances.

## Evidence and limitations
Standalone PostgreSQL rehearsal provisions distinct owner/runtime and environment marker, refuses duplicate initialization, refuses a fixture marker and direct journal-write grant, then runs authenticated wallet and rejects a receipt with no valid verifier evidence. Test intentionally uses a rejecting verifier for the database boundary; previously tested synthetic certificate chain is not genuine Apple Sandbox. Startup rejects missing official root configuration. Genuine Apple trust-chain/OCSP network verification, real receipts, product metadata, identity-based recovery, permanent entitlements, physical device transport (authenticated HTTPS), production schema/roles, integration with game economy, refund support, account deletion, live notification endpoint and hosting remain open. No payment credentials have been acquired or shared.

Official documentation: https://developer.apple.com/help/app-store-connect/test-in-app-purchases/create-a-sandbox-apple-account ; https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/overview-for-configuring-in-app-purchases ; https://developer.apple.com/documentation/storekit/testing-in-app-purchases-with-sandbox .
