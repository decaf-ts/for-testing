/**
 * @module for-testing/importer/junit
 * @description JUnit XML parsing and test-case status mapping.
 */
import fs from "node:fs";
import { style } from "@decaf-ts/logging";
import {
  TEST_KEY_PATTERN,
} from "./constants";
import type {
  EvidenceBucket,
  ExecutionResult,
  ParsedTestCase,
} from "./types";
import {
  extractExecutionItem,
  extractKeyFromValues,
  normalizeArray,
  shorten,
} from "./keys";

/**
 * @description Maps a JUnit test-case record to a test-management status
 * @summary Entries carrying `failure` or `error` map to `FAILED`, `skipped`
 * to `TODO`, everything else to `PASSED`
 * @param {object} testcase the parsed test-case record
 * @param {unknown} [testcase.failure] the failure payload, when present
 * @param {unknown} [testcase.error] the error payload, when present
 * @param {unknown} [testcase.skipped] the skipped marker, when present
 * @return {("PASSED"|"FAILED"|"TODO")} the mapped status
 * @memberOf module:for-testing
 */
export const mapStatusForCase = (testcase: {
  failure?: unknown;
  error?: unknown;
  skipped?: unknown;
}): "PASSED" | "FAILED" | "TODO" => {
  if ("failure" in testcase || "error" in testcase) return "FAILED";
  if ("skipped" in testcase) return "TODO";
  return "PASSED";
};

/**
 * @description Extracts XML attributes from a tag's raw attribute string
 * @summary Parses `name="value"` pairs into a record keyed by `@_<name>`,
 * matching the attribute keys used by the JUnit parse path
 * @param {string} input the raw attribute text of an XML tag
 * @return {Record<string, string>} the parsed attributes
 * @memberOf module:for-testing
 */
export const extractAttributes = (
  input: string
): Record<string, string> => {
  const attributes: Record<string, string> = {};
  const attrPattern = /([A-Za-z0-9_:.-]+)=["']([^"']*)["']/g;
  let match: RegExpExecArray | null;
  while ((match = attrPattern.exec(input))) {
    attributes[`@_${match[1]}`] = match[2];
  }
  return attributes;
};

/**
 * @description Extracts the inner text of an XML tag from a block
 * @summary Matches the first `<tag ...>text</tag>` occurrence and strips
 * CDATA wrappers. Self-closing tags (e.g. `<failure .../>`) have no inner
 * text, so their `message` or `type` attribute is returned instead (empty
 * string when neither is present)
 * @param {string} block the XML fragment to search
 * @param {string} tagName the tag whose text is extracted
 * @return {string | undefined} the trimmed text, the fallback attribute
 * value, or undefined when the tag is absent
 * @memberOf module:for-testing
 */
export const extractTagText = (
  block: string,
  tagName: string
): string | undefined => {
  const match = block.match(
    new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "i")
  );
  if (match) {
    return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
  }

  const selfClosing = block.match(
    new RegExp(`<${tagName}\\b([^>]*?)\\/>`, "i")
  );
  if (!selfClosing) return undefined;
  const attributes = extractAttributes(selfClosing[1] || "");
  return attributes["@_message"] ?? attributes["@_type"] ?? "";
};

/**
 * @description Regex-based JUnit XML parser
 * @summary Parser producing the `{ testsuite: [...] }` shape consumed by
 * {@link parseJunitFile}, including test-case attributes and
 * `failure`/`error`/`skipped` children. The module deliberately has no XML
 * parser dependency, so this self-contained implementation is the only parse
 * path.
 * @param {string} xml the JUnit XML document
 * @return {unknown} the parsed structure, or `{}` when no suites matched
 * @memberOf module:for-testing
 */
export const parseFallbackJunit = (xml: string): unknown => {
  const suites: Array<Record<string, unknown>> = [];
  const suitePattern = /<testsuite\b([^>]*)>([\s\S]*?)<\/testsuite>/gi;
  let suiteMatch: RegExpExecArray | null;

  while ((suiteMatch = suitePattern.exec(xml))) {
    const suiteAttrs = extractAttributes(suiteMatch[1] || "");
    const suiteBody = suiteMatch[2] || "";
    const testcases: Array<Record<string, unknown>> = [];
    const testcasePattern = /<testcase\b([^>]*?)(\/?)>/gi;
    const closingTag = "</testcase>";
    let testcaseMatch: RegExpExecArray | null;

    while ((testcaseMatch = testcasePattern.exec(suiteBody))) {
      const attrSource = testcaseMatch[1] || "";
      const testcaseAttrs = extractAttributes(attrSource);
      const selfClosing = testcaseMatch[2] === "/";
      let body = "";
      if (!selfClosing) {
        const closeAt = suiteBody
          .toLowerCase()
          .indexOf(closingTag, testcasePattern.lastIndex);
        if (closeAt !== -1) {
          body = suiteBody.slice(testcasePattern.lastIndex, closeAt);
          testcasePattern.lastIndex = closeAt + closingTag.length;
        }
      }
      const testcase: Record<string, unknown> = {
        ...testcaseAttrs,
      };

      const failureText = extractTagText(body, "failure");
      if (failureText !== undefined) {
        testcase.failure = failureText;
      }

      const errorText = extractTagText(body, "error");
      if (errorText !== undefined) {
        testcase.error = errorText;
      }

      if (/<skipped\b/i.test(body)) {
        testcase.skipped = {};
      }

      testcases.push(testcase);
    }

    suites.push({
      ...suiteAttrs,
      testcase: testcases,
    });
  }

  return suites.length ? { testsuite: suites } : {};
};

/**
 * @description Parses a JUnit XML report into the provider-agnostic
 * test-case model
 * @summary Associates every test-case entry with its test key, maps its
 * status, extracts failure text as the actual result, and enriches entries
 * with evidence and response details from the matching
 * {@link EvidenceBucket}. Step and precondition entries are folded into
 * their owning test; a test's status becomes `FAILED` when any of its
 * entries failed
 * @param {string} junitPath the JUnit XML report path
 * @param {Map<string, EvidenceBucket>} buckets evidence buckets by test
 * key, as built by {@link buildAssetBuckets}
 * @return {Promise<Array<ParsedTestCase>>} the parsed test cases
 * @throws {Error} when the JUnit file cannot be read
 * @memberOf module:for-testing
 */
export const parseJunitFile = async (
  junitPath: string,
  buckets: Map<string, EvidenceBucket>
): Promise<ParsedTestCase[]> => {
  const xml = fs.readFileSync(junitPath, "utf8");
  const parsed = parseFallbackJunit(xml);
  const parsedRecord = parsed as {
    testsuite?: unknown;
    testsuites?: { testsuite?: unknown };
  };
  const suites = [
    ...normalizeArray(parsedRecord.testsuite as unknown[] | undefined),
    ...normalizeArray(parsedRecord.testsuites?.testsuite as unknown[] | undefined),
  ];

  const tests = new Map<string, ParsedTestCase>();

  for (const suite of suites) {
    const suiteRecord = suite as Record<string, unknown>;
    const suiteName =
      typeof suiteRecord["@_name"] === "string"
        ? suiteRecord["@_name"]
        : undefined;
    const testCases = normalizeArray(suiteRecord.testcase as unknown[] | undefined);
    const suiteTestKey = extractKeyFromValues([suiteName], TEST_KEY_PATTERN);

    for (const testCase of testCases) {
      const testCaseRecord = testCase as Record<string, unknown>;
      const labelledValues = [
        testCaseRecord["@_name"],
        testCaseRecord["@_classname"],
        suiteName,
      ].filter((value): value is string => typeof value === "string");
      const labelledValue = labelledValues[0];
      const executionItem = extractExecutionItem(labelledValue);
      if (!executionItem) continue;

      const owningTestKey = extractKeyFromValues(
        labelledValues,
        TEST_KEY_PATTERN,
        "first"
      );
      const caseTestKey = extractKeyFromValues(labelledValues, TEST_KEY_PATTERN);
      const testKey = suiteTestKey || owningTestKey || caseTestKey;

      if (!testKey) {
        console.warn(
          `⚠️ Skipping testcase without a PTP key (${testCaseRecord["@_name"] || testCaseRecord["@_classname"] || "unknown"}).`
        );
        continue;
      }

      const status = mapStatusForCase(testCaseRecord);
      const comment = (
        testCaseRecord["@_name"] ||
        testCaseRecord["@_classname"] ||
        suiteName ||
        "(untitled step)"
      ).toString();

      const failureRaw = testCaseRecord.failure || testCaseRecord.error;
      let failureText = "";
      if (failureRaw) {
        if (typeof failureRaw === "string") {
          failureText = failureRaw;
        } else if (typeof failureRaw === "object") {
          const failureRecord = failureRaw as Record<string, unknown>;
          if (typeof failureRecord["#text"] === "string") {
            failureText = failureRecord["#text"];
          } else if (typeof failureRecord["@_message"] === "string") {
            failureText = failureRecord["@_message"];
          } else {
            failureText = JSON.stringify(failureRecord);
          }
        } else {
          failureText = JSON.stringify(failureRaw);
        }
      }

      const trimmed = style(failureText).clear().toString();
      let actualResult = trimmed ? shorten(trimmed) : "OK";

      const bucket: ParsedTestCase = tests.get(testKey) ??
        ({
          testKey,
          status: "PASSED" as const,
          steps: [],
          preconditions: [],
          comment,
          actualResult,
        } as ParsedTestCase);
      tests.set(testKey, bucket);

      const executionResult: ExecutionResult = {
        status,
        comment,
        actualResult,
      };

      const assetBucket = buckets.get(testKey);
      if (assetBucket && executionItem) {
        const evidenceMap =
          executionItem.kind === "step"
            ? assetBucket.steps
            : assetBucket.preconditions;
        const responseMap =
          executionItem.kind === "step"
            ? assetBucket.responses
            : assetBucket.preconditionResponses;

        const executionEvidence = evidenceMap.get(executionItem.key);
        if (executionEvidence && executionEvidence.length) {
          executionResult.evidences = executionEvidence;
        }

        const responseDetails = responseMap.get(executionItem.key);
        if (responseDetails) {
          actualResult = shorten(
            [responseDetails.status, responseDetails.report]
              .filter(Boolean)
              .join("\n")
          );
          executionResult.actualResult = actualResult;
        }
      }

      if (assetBucket && assetBucket.general.length) {
        bucket.evidence = assetBucket.general;
      }

      if (!executionItem) {
        if (assetBucket?.directResponse) {
          actualResult = shorten(
            [assetBucket.directResponse.status, assetBucket.directResponse.report]
              .filter(Boolean)
              .join("\n")
          );
        }

        bucket.status = status;
        bucket.comment = comment;
        bucket.actualResult = actualResult;
        if (status === "FAILED") {
          bucket.status = "FAILED";
        }
        continue;
      }

      if (executionItem.kind === "step") {
        bucket.steps.push({
          key: executionItem.key,
          status,
          comment,
          actualResult: executionResult.actualResult,
          evidences: executionResult.evidences,
        });
      } else {
        bucket.preconditions.push({
          key: executionItem.key,
          status,
          comment,
          actualResult: executionResult.actualResult,
          evidences: executionResult.evidences,
        });
      }

      if (status === "FAILED") {
        bucket.status = "FAILED";
      }
    }
  }

  return Array.from(tests.values());
};
