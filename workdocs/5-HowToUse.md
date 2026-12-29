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
