/**
 * @module for-testing/importer/constants
 * @description Key patterns, evidence limits, default paths and response filename constants for
 * the JUnit/evidence importer.
 */
import { MIME_MAP } from "./mime";

/**
 * @description Pattern matching Xray/AgileTest test keys (`PTP-<number>`)
 * inside JUnit suite and test-case names
 * @summary Case-insensitive test-key pattern used to associate JUnit
 * entries (and evidence directories) with their test-management test
 * @constant TEST_KEY_PATTERN
 * @memberOf module:for-testing
 */
export const TEST_KEY_PATTERN = /PTP-\d+/i;

/**
 * @description Pattern matching numbered step references (`STEP 1`,
 * `STEP-2`, `STEP_3`) and capturing the step number
 * @summary Case-insensitive step-key pattern whose first capture group is
 * the step number
 * @constant STEP_KEY_PATTERN
 * @memberOf module:for-testing
 */
export const STEP_KEY_PATTERN = /STEP[-\s_]*(\d+)/i;

/**
 * @description Pattern matching numbered precondition references
 * (`PRECONDITION 1`, `PRECONDITION-2`) and capturing the number
 * @summary Case-insensitive precondition-key pattern whose first capture
 * group is the precondition number
 * @constant PRECONDITION_KEY_PATTERN
 * @memberOf module:for-testing
 */
export const PRECONDITION_KEY_PATTERN = /PRECONDITION[-\s_]*(\d+)/i;

/**
 * @description Pattern matching a precondition label followed by a jira
 * test key (e.g. `PRECONDITION PTP-123`), capturing the key
 * @summary Precondition pattern whose first capture group is the jira key
 * of the referenced precondition
 * @constant PRECONDITION_JIRA_KEY_PATTERN
 * @memberOf module:for-testing
 */
export const PRECONDITION_JIRA_KEY_PATTERN =
  /PRECONDITION(?:[-\s_]*\d+)?[\s\-:]*?(PTP-\d+)/i;

/**
 * @description File extensions accepted as evidence attachments
 * @summary Frozen list derived from the keys of {@link MIME_MAP}; any other
 * extension is skipped with a warning by {@link collectEvidenceFromDir}
 * @constant EVIDENCE_ALLOWED_EXTENSIONS
 * @memberOf module:for-testing
 */
export const EVIDENCE_ALLOWED_EXTENSIONS: readonly string[] = Object.freeze(
  Object.keys(MIME_MAP)
);

/**
 * @description Maximum size (in bytes) a single evidence file may reach
 * @summary Larger files are rejected by {@link createEvidenceFromFile} and
 * skipped with a warning by {@link collectEvidenceFromDir}
 * @constant EVIDENCE_MAX_FILE_BYTES
 * @memberOf module:for-testing
 */
export const EVIDENCE_MAX_FILE_BYTES = 20 * 1024 * 1024;

/**
 * @description Maximum combined size (in bytes) of evidence collected in one
 * run
 * @summary Once the cap is reached, {@link collectEvidenceFromDir} skips any
 * further files and warns once
 * @constant EVIDENCE_MAX_TOTAL_BYTES
 * @memberOf module:for-testing
 */
export const EVIDENCE_MAX_TOTAL_BYTES = 100 * 1024 * 1024;

/**
 * @description Default directory scanned for per-test evidence artifacts
 * @summary Evidence root used when neither `ASSETS__PATH` nor
 * `TEST_REPORTER_STORAGE_PATH` is set
 * @constant DEFAULT_ASSETS_PATH
 * @memberOf module:for-testing
 */
export const DEFAULT_ASSETS_PATH = "workdocs/reports/evidences";

/**
 * @description Default location of the JUnit XML report consumed by the
 * teardowns
 * @summary JUnit report path used when `JUNIT_PATH` is not set
 * @constant DEFAULT_JUNIT_PATH
 * @memberOf module:for-testing
 */
export const DEFAULT_JUNIT_PATH = "workdocs/reports/junit/junit-report.xml";

/**
 * @description Maximum length (in characters) a textual result may reach
 * before it is truncated
 * @summary Truncation threshold applied by {@link shorten} to failure
 * messages and response reports
 * @constant SHORTEN_MAX
 * @memberOf module:for-testing
 */
export const SHORTEN_MAX = 4000;

/**
 * @description File name of the JSON step-response artifact stored inside
 * an evidence directory
 * @summary Name of the `response.json` file read by
 * {@link readStepResponseFromDir} to enrich a step's actual result
 * @constant RESPONSE_FILENAME
 * @memberOf module:for-testing
 */
export const RESPONSE_FILENAME = "response.json";
