/**
 * @module for-testing/importer/keys
 * @description Test/step/precondition key extraction and value normalization helpers.
 */
import {
  PRECONDITION_JIRA_KEY_PATTERN,
  PRECONDITION_KEY_PATTERN,
  SHORTEN_MAX,
  STEP_KEY_PATTERN,
} from "./constants";
import type { ExecutionItem } from "./types";

/**
 * @description Truncates a value to `max` characters, appending an
 * explicit truncation marker
 * @summary Guards uploaded comments and actual results against oversized
 * payloads; empty values become an empty string
 * @param {string} value the text to shorten
 * @param {number} [max=SHORTEN_MAX] the maximum length before truncation
 * @return {string} the (possibly truncated) text
 * @memberOf module:for-testing
 */
export const shorten = (value: string, max = SHORTEN_MAX): string => {
  if (!value) return "";
  return value.length > max ? `${value.slice(0, max)}\n...(truncated)` : value;
};

/**
 * @description Normalizes an optional single-or-array value to an array
 * @summary XML parsers may collapse single entries; this restores a
 * uniform array shape
 * @template T the element type
 * @param {T | T[] | undefined} value the value to normalize
 * @return {T[]} the value as an array (empty when undefined)
 * @memberOf module:for-testing
 */
export const normalizeArray = <T>(value: T | T[] | undefined): T[] => {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
};

/**
 * @description Extracts the first matching key from a list of values,
 * uppercased
 * @summary Scans the values in order and returns the first (or last) match
 * of the pattern, uppercased
 * @param {unknown[]} values the candidate values (usually suite/test-case
 * names); non-string values are skipped
 * @param {RegExp} pattern the key pattern to match
 * @param {("first"|"last")} [strategy="last"] whether to keep the first or
 * the last match within a single value
 * @return {string | null} the uppercased match, or null when nothing
 * matched
 * @memberOf module:for-testing
 */
export const extractKeyFromValues = (
  values: unknown[],
  pattern: RegExp,
  strategy: "first" | "last" = "last"
): string | null => {
  for (const value of values) {
    if (typeof value !== "string" || !value) continue;
    const matches = Array.from(value.matchAll(new RegExp(pattern, "gi")));
    if (!matches.length) continue;
    const match = strategy === "first" ? matches[0] : matches[matches.length - 1];
    return match[0].toUpperCase();
  }
  return null;
};

/**
 * @description Extracts a numbered key (e.g. `STEP-001`) from a value
 * matching a numbered pattern
 * @summary Matches the pattern, zero-pads the captured number to three
 * digits and prefixes it
 * @param {unknown} value the candidate value; non-strings yield null
 * @param {RegExp} pattern the pattern whose first capture group is the
 * number
 * @param {string} prefix the key prefix (e.g. `STEP`)
 * @return {string | null} the formatted key (`<prefix>-<number>`), or null
 * @memberOf module:for-testing
 */
export const extractNumberedKey = (
  value: unknown,
  pattern: RegExp,
  prefix: string
): string | null => {
  if (typeof value !== "string" || !value) return null;
  const match = value.match(pattern);
  if (!match) return null;
  const number = Number.parseInt(match[1] || "", 10);
  if (Number.isNaN(number)) return null;
  return `${prefix}-${String(number).padStart(3, "0")}`;
};

/**
 * @description Extracts a step key (`STEP-001`) from a value
 * @summary Convenience wrapper over {@link extractNumberedKey} with the
 * step pattern and prefix
 * @param {unknown} value the candidate value
 * @return {string | null} the step key, or null when absent
 * @memberOf module:for-testing
 */
export const extractStepKey = (value: unknown): string | null =>
  extractNumberedKey(value, STEP_KEY_PATTERN, "STEP");

/**
 * @description Extracts a numbered precondition key (`PRECONDITION-001`)
 * from a value
 * @summary Convenience wrapper over {@link extractNumberedKey} with the
 * precondition pattern and prefix
 * @param {unknown} value the candidate value
 * @return {string | null} the precondition key, or null when absent
 * @memberOf module:for-testing
 */
export const extractPreconditionKey = (value: unknown): string | null =>
  extractNumberedKey(value, PRECONDITION_KEY_PATTERN, "PRECONDITION");

/**
 * @description Extracts the jira key referenced by a precondition label
 * @summary Matches `PRECONDITION ... PTP-<number>` and returns the
 * uppercased jira key
 * @param {unknown} value the candidate value
 * @return {string | null} the uppercased jira key, or null when absent
 * @memberOf module:for-testing
 */
export const extractPreconditionJiraKey = (value: unknown): string | null => {
  if (typeof value !== "string" || !value) return null;
  const match = value.match(PRECONDITION_JIRA_KEY_PATTERN);
  return match ? match[1].toUpperCase() : null;
};

/**
 * @description Determines which execution item (step or precondition) a
 * value references
 * @summary Tries step, precondition-jira and numbered-precondition keys in
 * order; returns null when the value references the test itself
 * @param {unknown} value the candidate value (test/suite/directory name)
 * @return {ExecutionItem} the discriminated execution item, or null
 * @memberOf module:for-testing
 */
export const extractExecutionItem = (value: unknown): ExecutionItem => {
  const stepKey = extractStepKey(value);
  if (stepKey) return { kind: "step", key: stepKey };

  const preconditionJiraKey = extractPreconditionJiraKey(value);
  if (preconditionJiraKey)
    return { kind: "precondition", key: preconditionJiraKey };

  const preconditionKey = extractPreconditionKey(value);
  if (preconditionKey) return { kind: "precondition", key: preconditionKey };

  return null;
};

/**
 * @description Reads a field from a jira-shaped object, looking at the
 * top level first and then inside `fields`
 * @summary Supports both flat and `fields`-nested jira payloads
 * @param {unknown} jiraData the jira object (flat or `{ fields: {...} }`)
 * @param {string} fieldName the field to read
 * @return {unknown} the field value, or undefined when absent
 * @memberOf module:for-testing
 */
export const extractJiraField = (
  jiraData: unknown,
  fieldName: string
): unknown => {
  if (!jiraData || typeof jiraData !== "object") return undefined;
  if (Object.prototype.hasOwnProperty.call(jiraData, fieldName)) {
    return (jiraData as Record<string, unknown>)[fieldName];
  }

  const fields = (jiraData as Record<string, unknown>).fields;
  if (fields && typeof fields === "object") {
    if (Object.prototype.hasOwnProperty.call(fields, fieldName)) {
      return (fields as Record<string, unknown>)[fieldName];
    }
  }

  return undefined;
};

/**
 * @description Finds an already-linked precondition by its jira key
 * @summary Scans a test's precondition list for one whose jira `key`
 * matches, so the teardown only warns about genuinely missing links
 * @param {Array<Object>} [preconditions] the precondition entries (each
 * carrying an optional `jira` object) associated with a test
 * @param {string} key the expected precondition key
 * @return {object | null} the matching entry, or null when none matches
 * @memberOf module:for-testing
 */
export const findExistingAssociatedPrecondition = (
  preconditions: Array<{ jira?: unknown }> | undefined,
  key: string
): { jira?: unknown } | null => {
  for (const precondition of preconditions || []) {
    const jiraKey = extractJiraField(precondition.jira, "key");
    if (jiraKey === key) return precondition;
  }
  return null;
};
