### Description

`@decaf-ts/for-testing` is the testing toolkit for decaf-ts packages. It packages the
evidence and reporting pipeline that used to live under `@decaf-ts/utils/tests` into its own
repository so runtime packages no longer carry test-only code.

The backend toolkit is the default export of the package root:

- `TestReporter` — collects test evidence (messages, objects, tables, attachments) into a
  report storage directory (defaults via `TEST_REPORTER_STORAGE_ENABLED` /
  `TEST_REPORTER_STORAGE_PATH`).
- `ConsumerRunner` — consumer/producer orchestration: forks the producer child process,
  collects consumer and producer logs, and compares them (through `defaultComparer` or
  `reportingComparer`) to assert ordering and interleaving across forked processes.
- jest helpers (`itReportsOnFailure`, `ReportExpect`) — report failures and evidence directly
  from jest tests, backed by the reporter plumbing (`ensureReporterCollectsEvidencesConfig`,
  `setReporter` / `getReporter`, `reportObjects`) and `runAndReport` for command-execution
  evidence. Both are deprecated in favor of the reported-testing API below, but remain fully
  retrocompatible.
- reported-testing API — a jest-analog `it` facade (`it`, `it.skip`, `it.only`, `it.todo`,
  `it.each`, `it.concurrent`, plus `it.report(...)` with `.skip` / `.only` / `.each` for
  evidence-reporting tests) and a framework-agnostic chainable `expect(actual)
  .referredToAs(label).to.*` assertion facade (also available as the reporter-scoped
  `TestReporter#expect`). Registration and assertions are proxied to the host test runner
  through framework adapters for jest, vitest and Playwright, selected via
  `configure({ framework })`, the `DECAF_TEST_FRAMEWORK` environment variable or runner
  environment sniffing.
- `JestPerformanceRunner` — runs performance scenarios and reports phase tables and charts.
- post-test import pipeline — `runJestXrayTeardown` / `runJestAgileTestTeardown` convert the
  JUnit report and evidence directories into Xray and AgileTest import payloads, and the decaf
  CLI module exposes the same engine as `decaf test report xray|agiletest`. Both teardowns are
  gated by their own environment flag (`ENABLE_XRAY_REPORT` / `ENABLE_AGILETEST_REPORT`, each
  must be `"true"`); once enabled, the import payload is always written locally and the upload
  only happens when the respective provider credentials are configured.

UI helpers live under the `@decaf-ts/for-testing/ui` subpath and are **not** re-exported from
the package root. That surface currently provides the Playwright screenshot storyboard
(`StoryboardRunner`, `StoryboardScenario`, `StoryboardConfig`, `applyStoryboardAction`) and the
framework-agnostic `StoryboardFlow` workflow graph (`runStoryboardFlow`, `validateStoryboardFlow`,
`StoryboardFlow`, `StoryboardFlowContext`, etc.).

```typescript
// backend toolkit (package root)
import { TestReporter, itReportsOnFailure } from "@decaf-ts/for-testing";

// UI toolkit (subpath only)
import { StoryboardRunner, type StoryboardScenario } from "@decaf-ts/for-testing/ui";
```

#### Migrating from `@decaf-ts/utils/tests`

`@decaf-ts/utils` no longer exports a `tests` subpath; the backend testing toolkit now lives
only here. To migrate:

1. Install the package (`npm install --save-dev @decaf-ts/for-testing`) and rewrite imports
   from `@decaf-ts/utils/tests` to `@decaf-ts/for-testing`. The backend export surface
   (`TestReporter`, the jest helpers, `ConsumerRunner`-based orchestration, the performance
   runner and the teardowns) is otherwise unchanged.
2. Adopt the surfaces this package adds: the `@decaf-ts/for-testing/ui` subpath (storyboard and
   `StoryboardFlow`), the `VERSION` / `COMMIT` / `FULL_VERSION` / `PACKAGE_NAME` build
   constants, and the reported-testing API (`it` / `it.report`, `expect`) described above.
