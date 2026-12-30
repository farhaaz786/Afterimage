# PostgreSQL sandbox payment core — 29 December 2026

## Scope
An isolated PostgreSQL implementation of the paid-coin ledger, not a production deployment. The prior SQLite service, native code, live web game, local game saves and test purchases are unchanged. No real-money products, hosting, live ads or remote listener are enabled. A loopback-only HTTP adapter and synthetic signed receipt integration test are included.

## Accounting
- Atomic transactions and database uniqueness enforce a single credit for each verified receipt and one debit for each spend action. Authentication is checked inside the transaction.
- Receipt accounting tracks credited coins, refunded coins and target refund percentage separately from review holds. The journal records signed-event-derived adjustments; partial then full refunds reconcile only the remaining amount. Reversals cannot restore more than previously deducted.
- Conservative transaction-scoped global advisory lock serializes updates across database connections. This deliberately prioritizes correctness over throughput. Per-account locking, pooling, load tests and a production availability design are outstanding.
- Receipt and notification validation requires an injected trusted verifier, sandbox IDs and a bound account; fixture-signed data is used for ledger tests, not real Apple purchases. The existing separate official-Apple-verifier suite remains in the repository. The loopback HTTP adapter is tested with the official Apple verifier and synthetic certificates; wiring a trusted verified production HTTP service is not completed.
- Accounts, hashed recovery credentials and nonce, expiring hashed identity sessions, logout, inventory limit and unique spend requests are included. Account deletion and formal retention remain open.
- Negative internal journal balance after spending refunded coins is preserved for review; visible wallet is nonnegative, spending is held. No automatic cash debt. Policy for resolving holds remains pending.

## Reproduction
Run `npm test --prefix payment-backend` for embedded PostgreSQL tests. The GitHub iOS workflow has a separate PostgreSQL 16.16 service-container job with a disposable fixture login. Its password is deliberately public and usable only for the test container; never reuse for a real service. The adapter refuses non-loopback addresses, unexpected database/user and an existing ledger schema by default; explicitly enabled restart tests may reattach only to the marked sandbox fixture. The actual server tests exercise simultaneous pooled connections, duplicate purchase/notification delivery, sequential and concurrent partial/full refund, replay, stale notification, reversal, competing spends, forced SQL rollback/retry, recovery and sign-out. The existing model and signed verification regression suites still run separately.

## Release gates
Real Apple Sandbox and production verification integration, production HTTP adapter with deployment-grade request and distributed rate limits, least-privilege deployment roles, authorized migration and reconciliation of existing records (no live migration performed), production catalog and account recovery/deletion, refund review workflow, notification-history reconciliation, encrypted backups and full disaster recovery (local abrupt restart rehearsal completed), monitoring and load testing, verified native integration and physical iPhone tests, independent audit, privacy/consumer review, founder approval. No production credentials or deployment configuration are included.

## Abrupt database restart rehearsal
On 29 December 2026 the isolated PostgreSQL 16.16 server was stopped immediately with an uncommitted refund after a completed purchase and spend. The restart test verified a different server start time, retained committed balance (300 coins), rolled back the uncommitted 500-coin refund and accepted purchase/spend replay without duplicate grants/debits. A legitimate full refund was then applied once, recording 500 credited and 500 refunded coins, with the internal spent-balance hold (-200). The test passed locally. The CI repeat kills and restarts only its disposable PostgreSQL service container. This is not a production backup, recovery time or recovery point objective validation.

## Operational follow-up (30 December 2026)
See [payment operations evidence and data lifecycle](IOS-PAYMENT-OPERATIONS.md): restricted SQL role, internal financial reconciliation, encrypted consistent logical snapshots and restore, bounded concurrent workload and expired authentication cleanup. Production account deletion, Apple record reconciliation, key custody and backup scheduling remain gated.
