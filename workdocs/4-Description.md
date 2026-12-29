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

#### Module structure

The source tree is split by responsibility while keeping the published entry points and export
surface unchanged (34 root exports, 39 importer type+value exports):

- `src/index.ts` — backend toolkit entry point (`@decaf-ts/for-testing`); re-exports the reporter,
  helpers, runners and teardowns, plus the `VERSION` / `COMMIT` / `FULL_VERSION` / `PACKAGE_NAME`
  build constants.
- `src/ui/` — UI testing surface exposed only through the `@decaf-ts/for-testing/ui` subpath
  (`index.ts`, `storyboard.ts`, `storyboard-flow.ts`).
- `src/importer/` — framework-agnostic JUnit/evidence importer split into focused modules:
  - `mime.ts` — `MIME_MAP` extension-to-content-type lookup
  - `constants.ts` — test/step/precondition key patterns, evidence limits, default paths,
    response filename
  - `types.ts` — evidence, execution and import-payload types
  - `keys.ts` — key extraction, normalization and shortening helpers
  - `evidence.ts` — evidence file/directory collection and asset buckets
  - `junit.ts` — JUnit XML parsing and test-case status mapping
  - `index.ts` — barrel re-exporting the complete importer surface
- `src/testImporter.ts` — thin re-export barrel over `./importer` that preserves the historical
  importer module path and its `@module for-testing/testImporter` JSDoc header.
- `src/jestTestImporter.ts` — removed. It was a deprecated, unreachable compatibility shim; import
  from `@decaf-ts/for-testing` or the `testImporter` barrel instead.

The legacy `itReportsOnFailure` and `ReportExpect` helpers remain exported and deprecated in favor
of `it.report(name, fn)` and the chainable `expect(actual).referredToAs(...).to.*` API.

#### Dependencies

`@decaf-ts/for-testing` declares ten runtime `dependencies` and five `peerDependencies` in
`package.json`. All five peers are marked optional in `peerDependenciesMeta`; `jest` and
`jest-html-reporters` are also listed there as optional even though they are installed as runtime
dependencies.

Runtime dependencies:

| Package | Role / rationale |
| --- | --- |
| `@decaf-ts/logging` | Required. Provides `sf` (string formatting) and `style` helpers used by reporter utilities and the JUnit importer. |
| `@decaf-ts/utils` | Required. Shared decaf-ts helpers used by the toolkit and the UI storyboard surface. |
| `commander` | Required. Builds the `decaf test report xray\|agiletest` CLI commands exposed by the decaf CLI module. |
| `styled-string-builder` | Required. Styled string output helper used by the reporter utilities. |
| `@types/jest` | Required (type-only). Ambient Jest types needed to compile the Jest helpers, tests and public TypeScript signatures. |
| `jest` | Runtime dependency, marked optional in `peerDependenciesMeta`. Host runner for the Jest framework adapter, the Jest helpers and the package's Jest-based test scripts. |
| `jest-html-reporters` | Runtime dependency, marked optional in `peerDependenciesMeta`. HTML evidence/reporter integration used by the coverage reporter config; `TestReporter` installs it on demand when missing. |
| `jest-junit` | Required. Emits the JUnit XML report (`workdocs/reports/junit/junit-report.xml`) consumed by the Xray/AgileTest teardowns and importer. |
| `ts-jest` | Required. TypeScript transform configured in `jest.config.cjs`. |
| `typescript` | Required. Compiler used by `ts-jest` and for type checking. |

Peer dependencies (all optional):

| Peer | Role / rationale | Optionality |
| --- | --- | --- |
| `@playwright/test` | Playwright framework adapter (`it` / `expect` proxying). | Optional (`peerDependenciesMeta.optional: true`); required only when the Playwright adapter is selected. |
| `chartjs-node-canvas` | Chart rendering for `TestReporter.reportGraph` and performance charts. | Optional; installed on demand at runtime. |
| `json2md` | Markdown table conversion for `TestReporter.reportTable`. | Optional; installed on demand at runtime. |
| `playwright` | Browser automation backing UI storyboards and CLI storyboard runs. | Optional; loaded only when a storyboard runs. |
| `vitest` | Vitest framework adapter (`it` / `expect` proxying). | Optional (`peerDependenciesMeta.optional: true`); required only when the Vitest adapter is selected. |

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
