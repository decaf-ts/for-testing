[![Banner](./workdocs/assets/decaf-logo.svg)](https://decaf-ts.github.io/for-testing/)
## @decaf-ts/for-testing

Testing toolkit for decaf-ts packages: evidence reporting, jest helpers, performance running and Xray/AgileTest teardowns, with a UI testing surface.


![Licence](https://img.shields.io/github/license/decaf-ts/for-testing.svg?style=plastic)
![GitHub language count](https://img.shields.io/github/languages/count/decaf-ts/for-testing?style=plastic)
![GitHub top language](https://img.shields.io/github/languages/top/decaf-ts/for-testing?style=plastic)

[![Build & Test](https://github.com/decaf-ts/for-testing/actions/workflows/jest-coverage.yaml/badge.svg?event=pull_request)](https://github.com/decaf-ts/for-testing/actions/workflows/jest-coverage.yaml)
[![CodeQL](https://github.com/decaf-ts/for-testing/actions/workflows/codeql-analysis.yml/badge.svg)](https://github.com/decaf-ts/for-testing/actions/workflows/codeql-analysis.yml)[![Snyk Analysis](https://github.com/decaf-ts/for-testing/actions/workflows/snyk-analysis.yaml/badge.svg)](https://github.com/decaf-ts/for-testing/actions/workflows/snyk-analysis.yaml)
[![Release](https://github.com/decaf-ts/for-testing/actions/workflows/release-on-merge-pr.yml/badge.svg?event=pull_request)](https://github.com/decaf-ts/for-testing/actions/workflows/release-on-merge-pr.yml)

![Open Issues](https://img.shields.io/github/issues/decaf-ts/for-testing.svg)
![Closed Issues](https://img.shields.io/github/issues-closed/decaf-ts/for-testing.svg)
![Pull Requests](https://img.shields.io/github/issues-pr-closed/decaf-ts/for-testing.svg)
![Maintained](https://img.shields.io/badge/Maintained%3F-yes-green.svg)

![Forks](https://img.shields.io/github/forks/decaf-ts/for-testing.svg)
![Stars](https://img.shields.io/github/stars/decaf-ts/for-testing.svg)
![Watchers](https://img.shields.io/github/watchers/decaf-ts/for-testing.svg)

![Node Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdecaf-ts%2Ffor-testing%2Fmaster%2Fpackage.json&label=Node&query=$.engines.node&colorB=blue)
![NPM Version](https://img.shields.io/badge/dynamic/json.svg?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdecaf-ts%2Ffor-testing%2Fmaster%2Fpackage.json&label=NPM&query=$.engines.npm&colorB=purple)

Documentation [here](https://decaf-ts.github.io/for-testing/), Test results [here](https://decaf-ts.github.io/for-testing/workdocs/reports/html/test-report.html) and Coverage [here](https://decaf-ts.github.io/for-testing/workdocs/reports/coverage/lcov-report/index.html)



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


### How to Use

- [Installation](#installation)
- [Backend toolkit examples](#backend-toolkit-examples)
- [UI toolkit surface](#ui-toolkit-surface)
- [Initial Setup](./workdocs/tutorials/For%20Developers.md#_initial-setup_)
- [Installation](./workdocs/tutorials/For%20Developers.md#installation)
- [Scripts](./workdocs/tutorials/For%20Developers.md#scripts)
- [Linting](./workdocs/tutorials/For%20Developers.md#testing)
- [CI/CD](./workdocs/tutorials/For%20Developers.md#continuous-integrationdeployment)
- [Publishing](./workdocs/tutorials/For%20Developers.md#publishing)
- [Structure](./workdocs/tutorials/For%20Developers.md#repository-structure)
- [IDE Integrations](./workdocs/tutorials/For%20Developers.md#ide-integrations)
  - [VSCode(ium)](./workdocs/tutorials/For%20Developers.md#visual-studio-code-vscode)
  - [WebStorm](./workdocs/tutorials/For%20Developers.md#webstorm)
- [Considerations](./workdocs/tutorials/For%20Developers.md#considerations)

#### Installation

```sh
npm install --save-dev @decaf-ts/for-testing
```

Requires Node >= 20 and npm >= 10. The package ships ESM and CJS builds from the package root,
plus the `./ui` subpath for the UI testing surface.

The package declares ten runtime `dependencies` and five optional `peerDependencies`
(`@playwright/test`, `chartjs-node-canvas`, `json2md`, `playwright`, `vitest`); the Dependencies
section in the Description lists every package with its role and optionality. The reporting
integrations `jest-html-reporters`, `json2md` and `chartjs-node-canvas` are only needed when you
use the corresponding reporter features (HTML evidence rendering, markdown tables, charts). When a
feature runs without its optional dependency available, the reporter installs it on demand at
runtime, so a plain install works without pre-declaring anything.

#### Backend toolkit examples

##### Evidence reporting in jest

Install the test-scoped reporter once, typically in a jest setup file:

```typescript
import {
  TestReporter,
  ensureReporterCollectsEvidencesConfig,
  setReporter,
} from "@decaf-ts/for-testing";

await ensureReporterCollectsEvidencesConfig();
setReporter(new TestReporter());
```

`ensureReporterCollectsEvidencesConfig` defaults `TEST_REPORTER_STORAGE_ENABLED` and
`TEST_REPORTER_STORAGE_PATH`, so evidence collection is on for tests using the jest helpers.

Then report failures and chained assertions from your tests:

```typescript
import {
  itReportsOnFailure,
  ReportExpect,
  getReporter,
  reportObjects,
} from "@decaf-ts/for-testing";

itReportsOnFailure("creates a resource", async () => {
  const response = await fetch("https://example.org/api/resource", { method: "POST" });

  const report = new ReportExpect();
  report.assertToBe(200, response.status, "status");
  report.assertToContain(await response.text(), "created", "body");

  await reportObjects(getReporter(), report, response);
});
```

`itReportsOnFailure` persists the failure `message` and `cause` through the test-scoped
reporter before rethrowing; `reportObjects` writes the response and the accumulated report
and throws when the chain carries failed assertions.

When evidence storage is enabled, reported evidence file names are derived from the
`reference` argument and sanitized: the reference is reduced to its base name, any character
outside `A-Za-z0-9._-` is replaced with `-`, and leading dots and dashes are stripped. Evidence
is always written inside the configured evidence root — a reference that would resolve outside
it is refused with an error.

##### Reported tests with `it` and `it.report`

The package exports a jest-analog `it` facade. Plain registrations proxy straight to the host
framework's own `it`/`test` primitives, so `it`, `it.skip`, `it.only`, `it.todo`, `it.each` and
`it.concurrent` behave exactly like the runner you are using:

```typescript
import { it } from "@decaf-ts/for-testing";

it("registers with the host runner", () => {
  /* ... */
});
it.skip("skipped", () => {
  /* ... */
});
it.only("focused", () => {
  /* ... */
});
it.todo("not written yet");
```

`it.report(name, fn, opts?)` registers an evidence-reporting test: when the handler throws, its
`message` and `cause` are persisted through the test-scoped reporter before the error is
rethrown, so the failure still shows up in the evidence report. The optional options object
accepts `reporter` (defaults to `getReporter()`) and `timeout` (forwarded to the framework when
supported):

```typescript
it.report("creates a resource", async () => {
  const response = await fetch("https://example.org/api/resource", { method: "POST" });
  // assertions accumulate through `expect` (next section)
});

it.report.skip("skipped reported test", () => {
  /* ... */
});
it.report.only("focused reported test", () => {
  /* ... */
});
```

`it.report.each` runs one evidence-reporting test per table row, in both the array form and the
tagged-template table form. In the tagged form the table headings become named row fields
(addressable as `$field` or a dotted `$row.field` path) and `$#` expands to the 1-based row
index:

```typescript
it.report.each([1, 2])("handles %d", (n: number) => {
  expect(n).referredToAs("value").to.beDefined();
});

it.report.each`
  value | expected
  ${1}  | ${2}
  ${3}  | ${4}
`("doubles $value", ({ value, expected }: { value: number; expected: number }) => {
  expect(value * 2).referredToAs("doubled").to.be(expected);
});
```

> [!TIP]
> The legacy `itReportsOnFailure(name, handler, skip?)` helper still works but is deprecated;
> it is now a thin wrapper over `it.report(name, fn)` / `it.report.skip(name, fn)`. Prefer the
> new surface.

##### Assertions with `expect`

`expect(actual)` builds a chainable, framework-agnostic assertion facade:

```typescript
import { expect, getReporter, reportObjects } from "@decaf-ts/for-testing";

expect(response.status).referredToAs("status").to.be(200);
expect(body).referredToAs("body").to.contain("created");
expect(errors).referredToAs("no errors").not.to.beTruthy();

const reporter = getReporter();
await reportObjects(reporter, reporter.expect, response);
```

Supported matchers: `to.be`, `to.equal`, `to.contain`, `to.beGreaterThan`,
`to.beGreaterThanOrEqual`, `to.beLessThan`, `to.beLessThanOrEqual`, `to.beDefined` and
`to.beTruthy`. `.not` negates only the next matcher. Like the legacy chain accumulator, each
matcher records one report line and one failure entry instead of aborting the test, and the
underlying assertion runs through the host framework's own `expect`, so failure semantics match
the runner.

Two accumulator scopes share the same API:

- `TestReporter#expect` — a reporter-scoped facade; every assertion made through one reporter
  instance accumulates on a single report owned by that reporter.
- the standalone `expect` export — reuses the `expect` facade of the reporter installed through
  `setReporter` when there is one, otherwise falls back to a shared standalone accumulator.

Accumulated assertions are persisted with `reportObjects(reporter, reporter.expect, response)`,
which writes the response and report objects and throws when the report carries failed
assertions.

> [!TIP]
> The legacy `ReportExpect` chain (`assertToBe`, `assertToContain`, ...) still works but is
> deprecated; `expect(actual).referredToAs("property").to.*` replaces it.

##### Framework adapters

The reported API resolves a framework adapter that proxies registration and assertions to the
host runner. Selection order:

1. `configure({ framework: "jest" | "vitest" | "playwright" })` — explicit, process-wide
2. `DECAF_TEST_FRAMEWORK=jest|vitest|playwright` environment variable
3. sniffed runner environment (`JEST_WORKER_ID`, `VITEST`/`VITEST_WORKSPACE_ID`/`VITEST_MODE`,
   `PLAYWRIGHT_TEST`/`PLAYWRIGHT_TEST_BASE_URL`/`PLAYWRIGHT_BROWSERS_PATH`)
4. otherwise jest, then vitest, then playwright, until one resolves

The resolved adapter is cached process-wide (`resetAdapter()` clears it); when nothing
resolves, the error names both override knobs. The vitest adapter additionally requires vitest
to be installed or `globals: true` in the vitest config, and the Playwright adapter requires
`@playwright/test`. Deviations per framework:

| Capability | jest | vitest | playwright |
| ---------- | ---- | ------ | ---------- |
| `it` / `it.skip` / `it.only` / `it.todo` | full | full | `todo` maps to `test.fixme` |
| `it.each` | full | full | not available (descriptive error) |
| `it.report.each` (array and tagged-table form) | full | full | full |
| `it.concurrent` | full | full | not available |
| `timeout` forwarded to the runner | yes | yes | no (Playwright configures timeouts itself) |

##### Xray / AgileTest report import via the CLI

The decaf CLI module exposes the same post-test importer as the programmatic teardowns:

```sh
decaf test report xray --junit workdocs/reports/junit/junit-report.xml --upload
decaf test report agiletest --dry-run
```

Options for `decaf test report <xray|agiletest> [--options]`:

| Option                 | Purpose                              | Default when omitted                                                                                            |
| ---------------------- | ------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| `--junit <path>`       | JUnit XML report path                | `JUNIT_PATH` env, else `workdocs/reports/junit/junit-report.xml`                                                 |
| `--evidences <dir>`    | evidence root directory              | `ASSETS__PATH` env, else `TEST_REPORTER_STORAGE_PATH`, else `workdocs/reports/evidences`                          |
| `--out <file>`         | payload output file                  | `workdocs/reports/evidences/tests/xray.json` / `agiletest.json`                                                   |
| `--execution-key <key>`| provider Test Execution issue key    | `XRAY_TEST_EXECUTION_KEY` (xray) / `AGILETEST_TEST_EXECUTION_KEY` (agiletest), else `TEST_EXECUTION_KEY`           |
| `--dry-run`            | parse only; nothing is written or uploaded | off                                                                                                         |
| `--upload`             | upload the generated payload to the provider | off                                                                                                       |

Upload credentials are read from the environment: Xray needs `XRAY_CLIENT_ID` and
`XRAY_CLIENT_SECRET` (they also drive the preconditions synchronization after an upload);
AgileTest needs `AGILETEST_HOST`, `AGILETEST_EMAIL` and `AGILETEST_API_TOKEN` (optional
`AGILETEST_BASE_PATH`, default `/rest/agiletest/1.0`, and `AGILETEST_IMPORT_PATH`, default
`/test/import`). Missing credentials skip the upload with a warning; the payload is still
written locally.

##### Consumer/producer orchestration

```typescript
import { ConsumerRunner, defaultComparer } from "@decaf-ts/for-testing";

const runner = new ConsumerRunner(
  "create",
  async (identifier: number) => {
    // consume one producer iteration
    return "";
  },
  defaultComparer
);

const result = await runner.run(5, 100, 5, true);
```

`ConsumerRunner` forks the producer child process, collects the producer and consumer logs,
and resolves with a `ComparerResult` holding both parsed log sets for the comparison.

##### Xray / AgileTest teardown

```typescript
import { runJestXrayTeardown, runJestAgileTestTeardown } from "@decaf-ts/for-testing";

// Xray: the teardown only runs when ENABLE_XRAY_REPORT === "true"
process.env.ENABLE_XRAY_REPORT = "true";
await runJestXrayTeardown();

// AgileTest: the teardown only runs when ENABLE_AGILETEST_REPORT === "true"
process.env.ENABLE_AGILETEST_REPORT = "true";
await runJestAgileTestTeardown();
```

Both teardowns read the JUnit report (`JUNIT_PATH`) and the evidence root
(`ASSETS__PATH`/`TEST_REPORTER_STORAGE_PATH`), and—once their flag is enabled—write the import
payload locally (`workdocs/reports/evidences/tests/xray.json` / `agiletest.json`); the upload
only happens when the respective credentials are configured. A disabled flag skips the whole
teardown, including the local payload.

#### UI toolkit surface

UI helpers are available only through the `@decaf-ts/for-testing/ui` subpath (the package root
does not export a `ui` namespace):

```typescript
import {
  StoryboardRunner,
  applyStoryboardAction,
  type StoryboardConfig,
  type StoryboardScenario,
} from "@decaf-ts/for-testing/ui";
```

The subpath exports the Playwright screenshot/guide runner (`StoryboardRunner`, which owns
isolated browser contexts, screenshots and the Markdown guide) and the standalone flow runner
described below.

#### Standalone Storyboard workflows

`StoryboardScenario<State>` supports an optional `flow` graph for long-running
workflows. The existing screenshot/guide path is unchanged. Execute a graph in
plain Node with `StoryboardRunner.runScenario(definition, { args, page, signal })`;
Jest and Playwright Test are not used. Pure tasks need no browser. Browser actions
use the provided Playwright-compatible page or the page assigned during initialization.

A flow supplies a fresh `state` factory, an `initial` state name, named `tasks`
and `conditions`, and a `states` map. Each state declares `actions`, ordered
`transitions` (`when` names a condition; `to: null` finishes), and optional `onError`.
Loops are transitions to earlier states. Optional `stopWhen` names an application
stop condition checked before every state/action, so a stop request cannot be
missed immediately before an operation. Actions can be existing `StoryboardAction`
objects or `{ type: "task", name: "..." }`. Undefined task/condition/transition
references are rejected before initialization. Failure to match a transition is
an error, not an implicit stop.

Tasks receive `{ state, args, page, signal, error }`. Shared state and the exact
page survive state changes. `error` contains the most recent failure routed to
an `onError` state. `initialize` and `finalize` are optional tasks; finalization
runs after initialization failures, action failures, successful completion, or
cancellation. The runner never clears storage or owns the page's lifecycle.
Cancellation is checked between actions/transitions; long tasks must cooperate
with `context.signal`. Cancellation bypasses application error transitions.

```ts
import { StoryboardRunner, type StoryboardScenario } from "@decaf-ts/for-testing/ui";

const definition: StoryboardScenario<{ checks: number }> = {
  id: "checks", section: "Example", title: "Three checks", route: "",
  flow: {
    initial: "check", state: () => ({ checks: 0 }),
    tasks: { check: ({ state }) => { state.checks++; } },
    conditions: { again: ({ state }) => state.checks < 3 },
    states: {
      check: {
        actions: [{ type: "task", name: "check" }],
        transitions: [{ when: "again", to: "check" }, { to: null }],
      },
    },
  },
};
const result = await StoryboardRunner.runScenario(definition);
// result.checks === 3
```

Use `new StoryboardRunner(config).runWithPage(page)` for existing screenshot
storyboards; it retains isolated contexts, screenshots, and guide generation.
Workflow definitions must use `runScenario` explicitly, so the screenshot runner
cannot silently discard their flow.

#### FAQ and known issues

- **Why does `import { ui } from "@decaf-ts/for-testing"` fail?** The root entry point exports
  only the backend toolkit. Import UI helpers from `@decaf-ts/for-testing/ui` instead.
- **`frontendTest` / `backendTest` / `expectReport` are not exported.** The Playwright reported
  fixtures are not part of the published 1.4.0 package; a project builds them with a local
  harness (for example `for-angular/tests/playwright/graph/graph-reported-harness.ts`) on top of
  Playwright's own `test`/`expect`. Use `@decaf-ts/for-testing/ui` for storyboards/workflows.
- **The Xray teardown is skipped with no error.** Check that `ENABLE_XRAY_REPORT=true` is set
  (and `ENABLE_AGILETEST_REPORT=true` for AgileTest); the flags are exact string comparisons.
- **Xray upload does not correlate a non-`PTP-` id.** `TEST_KEY_PATTERN` in
  `src/importer/constants.ts` (re-exported through the `src/testImporter.ts` barrel) is still
  `/PTP-\d+/i`. The local payload and evidence are still built; report the upstream gap rather
  than inventing a `PTP-` id.
- **`src/jestTestImporter.ts` import fails.** The deprecated, unreachable shim was removed when
  the importer was split into `src/importer/`. Import the importer from the package root or from
  `src/testImporter.ts`, which re-exports `./importer`.
- **Which test API should new tests use?** Prefer the reported-testing surface
  (`it` / `it.report`, `expect(actual).referredToAs(...).to.*`); the legacy
  `itReportsOnFailure` / `ReportExpect` helpers remain supported and deprecated.
- **Storyboard workflow exits before its first task.** `StoryboardRunner.runScenario` requires
  `scenario.flow`; plain screenshot definitions must use `new StoryboardRunner(config).runWithPage(page)`.


### Related

[![Readme Card](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=for-testing)](https://github.com/decaf-ts/for-testing)
[![Readme Card](https://github-readme-stats.vercel.app/api/pin/?username=decaf-ts&repo=utils)](https://github.com/decaf-ts/utils)


### Social

[![LinkedIn](https://img.shields.io/badge/LinkedIn-0077B5?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/TiagoVenceslau/)




#### Languages

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![NodeJS](https://img.shields.io/badge/Node.js-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![ShellScript](https://img.shields.io/badge/Shell_Script-121011?style=for-the-badge&logo=gnu-bash&logoColor=white)

## Getting help

If you have bug reports, questions or suggestions, please [create a new issue](https://github.com/decaf-ts/for-testing/issues/new/choose).

## Contributing

I am grateful for any contributions made to this project. Please read [this](./workdocs/tutorials/Contributing.md) to get started.

## Supporting

The first and easiest way you can support it is by [Contributing](./workdocs/tutorials/Contributing.md). Even just finding a typo in the documentation is important.

Financial support is always welcome and helps keep both me and the project alive and healthy.

So if you can, if this project in any way. either by learning something or simply by helping you save precious time, please consider donating.

## License

This project is released under the [MIT License](./LICENSE.md).

By developers, for developers...