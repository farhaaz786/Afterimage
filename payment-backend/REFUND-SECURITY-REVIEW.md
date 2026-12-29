# Refund reconciliation security review — 29 December 2026

Status: development fix, pending independent audit. Sandbox only. No real payments or deployment.

## Independent reproduction
GitHub iOS development base f3526e2c3bcc7b74d6dcc70c4ecd87a880112585 was unchanged at inspection. Source blob 7378579e8bb156e93c96ccc7c8fe6b53d01f7f43 matched the local original. On the original code, a controlled verified receipt fixture for 500 coins, then a 50% REFUND and a 100% REFUND produced:

| Step | Result | Actual balance | Expected |
| --- | --- | ---: | ---: |
| Purchase | granted | 500 | 500 |
| 50% refund | review-required | 500 | 250 |
| Full refund | refunded | 500 | 0 |

The independent reproduction script exited 1 because the balance was not zero. Root cause: the partial-refund branch set blocked=1 without posting a debit; the full-refund branch debited only if credited && !blocked. This conflated a restriction with an accounting fact.

## Accounting model
- New receipt_accounting record separates gross credited coins, actual net refunded coins, latest target percentage and signed snapshot watermark. Existing credited/blocked columns remain compatibility/eligibility flags, not financial proof. Append-only entries remain the wallet authority; refund_events records applied percentages, deltas, transaction signature time and notification UUID when present.
- Apple documents revocationPercentage as the percent of the transaction refunded or revoked (integer milliunits, 0..100000), revocationType distinguishes full/prorated refunds; it instructs proportional removal of consumable content. We interpret a verified percentage as an absolute transaction snapshot, not an incremental additional percentage; repeated/larger snapshots adjust only the difference. We have not independently verified multiple real Apple partial refunds on the same transaction. Lower/contradictory percentages without explicit reversal are held for reconciliation. Fractional coins round down in the customer's favour; full refund always deducts the entire gross grant. This sandbox rounding/hold policy is not a final commercial policy.
- REFUND_REVERSED restores only the net amount previously deducted; an uncredited, eligible purchase can use the original one-time grant path. Stale event/snapshot ordering, repeated UUIDs, same-time conflicts and unsigned/inconsistent payloads are guarded. A valid partial refund before the initial purchase creates no coins; a later verified purchase credits only the unrefunded portion in the same transaction. Review holds intentionally remain separate and continue to prevent spending pending manual review; they never prevent a valid full refund or credited-coin reversal from being posted.
- Ledger entry, accounting projection, lifecycle state, refund event and notification acknowledgement are committed together under BEGIN IMMEDIATE and WAL/FULL synchronous SQLite. No claim of distributed production database guarantees. After purchased coins have been spent, the full debit remains in the journal, spendable balance floors at zero and a review hold prevents further paid spending, not free gameplay. No automatic charges or monetary debt.
- v1 migration reads the historical grant/refund/reversal journal and derives actual amounts under an atomic migration marker. Existing accounts, balances, inventory, receipt records, review records and notifications are preserved. A previously blocked refund with partial-review history has unknown target until verified replay; it is flagged, not silently written off or guessed. A verified replay of an already acknowledged legacy refund can repair the missed debit once. Preserve the previous journal and notification acknowledgement. A historical unexplained journal inconsistency fails closed. No real player database migrated; only fixture databases.
- Both notification and nested transaction still require the unchanged official Apple JWS verifier, environment and bundle checks. No dependency replacement or mode expansion.

## Evidence
32 backend tests plus one signed-snapshot case (33 total; original 15 unchanged, 18 additional). All 33 passed locally. 65 existing regression tests passed; asset build, CSP, cache fingerprint and offline cache tests passed. Includes separate worker SQLite connections, simulated failure before acknowledgement, abrupt process exit after commit, uncommitted SQLite transaction exit, valid/invalid controlled fixtures and v1 migration scenarios. Successful Apple transaction payloads are fixtures, not genuine Apple Sandbox JWS; official verifier negative test is unchanged. Production and physical tests remain pending.
Example fixed balance: 500 -> 250 -> 0; journal refund entries -250, -250. Duplicate callbacks change neither. Reversal credits the actual outstanding deduction only.

## Dependency
npm registry queries showed @apple/app-store-server-library latest 4.0.0 requiring jsrsasign ^11.1.5; current exact lock 11.1.5 is deprecated/no longer maintained. Maintainer announced end of support 14 August 2026. GitHub advisories CVE-2026-4599, CVE-2026-4601 and CVE-2026-4603 affect earlier versions below 11.1.1; npm audit of the actual backend lock returned zero known vulnerabilities. No maintained official Node upgrade removing jsrsasign found. Zero advisories is not proof of safety. Keep existing pins unchanged; open release gate for maintained/independently reviewed verification stack, real Apple signature/OCSP compatibility and dependency security assessment. No unreviewed crypto substitution.

## Sources
- https://developer.apple.com/documentation/appstoreservernotifications/revocationpercentage
- https://developer.apple.com/documentation/appstoreservernotifications/revocationtype
- https://developer.apple.com/videos/play/wwdc2025/249/
- https://developer.apple.com/documentation/appstoreservernotifications/notificationtype
- https://developer.apple.com/documentation/appstoreservernotifications/signeddate
- https://developer.apple.com/documentation/appstoreservernotifications/notificationuuid
- https://github.com/kjur/jsrsasign
- https://github.com/apple/app-store-server-library-node/blob/main/package.json
- https://github.com/advisories/GHSA-5jx8-q4cp-rhh6
- https://github.com/advisories/GHSA-w8q8-93cx-6h7r
- https://github.com/advisories/GHSA-464q-cqxq-xhgr

Remaining critical gates: genuine Apple Sandbox events and reconciliation API/history, manual review resolution/support and refund policy, PostgreSQL transaction/concurrency/backup evidence, maintained cryptographic verification stack, native integration, and independent security sign-off. No integration into main or current iOS test branch until approved.
