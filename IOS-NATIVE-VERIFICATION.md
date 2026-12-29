# Native Xcode verification — 29 December 2026

Isolated branch dev/nova-streak-ios-native-verification, based on 5ddc1f2358766b99ea421fde721c1d3061d084f3. The repository is public and the workflow uses a standard GitHub-hosted macOS runner, not a paid larger runner. No signing, Apple credentials, publishing, or external payment service. Ordinary founder build and main remain unchanged.

The workflow compiles two Debug simulator builds with separate derived data: ordinary and explicit simulator-only payment experiment. It checks Mach-O symbols for absence/presence of the experimental controller, then separately installs and launches each in an ephemeral iPhone simulator and checks that the process survives a brief smoke test. Purchase initiation explicitly disabled; no Apple Sandbox account, local test transaction, credentials, real payments, or live ad configuration. The simulator is removed after each variant. A passing process check is not proof of UI, real StoreKit, physical performance, or payment correctness.

See the workflow run for actual results; do not mark native tests passed merely because the workflow is defined. Both earlier Linux workflows on 5ddc1f2 completed successfully. Independent auditor reported static review of refund fix; independent test execution and actual Sandbox end-to-end remain outstanding. Physical iPhone tests and compliance stay open.

GitHub standard public-repository runner pricing reference: https://docs.github.com/en/actions/reference/runners/github-hosted-runners
