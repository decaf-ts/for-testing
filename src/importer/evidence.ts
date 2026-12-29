/**
 * @module for-testing/importer/evidence
 * @description Evidence file/directory collection, response parsing and asset bucket building.
 */
import fs from "node:fs";
import path from "node:path";
import {
  EVIDENCE_ALLOWED_EXTENSIONS,
  EVIDENCE_MAX_FILE_BYTES,
  EVIDENCE_MAX_TOTAL_BYTES,
  RESPONSE_FILENAME,
  STEP_KEY_PATTERN,
  TEST_KEY_PATTERN,
} from "./constants";
import { MIME_MAP } from "./mime";
import type {
  EvidenceAttachment,
  EvidenceBucket,
  ResponseDetails,
} from "./types";
import { extractExecutionItem } from "./keys";

const isResponseFilename = (filename: string): boolean =>
  /^response(?:_v\d+)?\.json$/i.test(filename);

/**
 * @description Reads a file into a base64 evidence attachment
 * @summary Builds an {@link EvidenceAttachment} from a file path, deriving
 * the content type from the extension via {@link MIME_MAP}. Files larger
 * than {@link EVIDENCE_MAX_FILE_BYTES} are rejected
 * @param {string} filePath the file to attach
 * @return {EvidenceAttachment} the attachment (without `contentType` when
 * the extension is unknown)
 * @throws {Error} when the file exceeds {@link EVIDENCE_MAX_FILE_BYTES}
 * @memberOf module:for-testing
 */
export const createEvidenceFromFile = (
  filePath: string
): EvidenceAttachment => {
  const { size } = fs.statSync(filePath);
  if (size > EVIDENCE_MAX_FILE_BYTES) {
    throw new Error(
      `Evidence file ${filePath} is ${size} bytes, exceeding the ${EVIDENCE_MAX_FILE_BYTES}-byte per-file limit.`
    );
  }
  const buffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_MAP[ext];
  return {
    filename: path.basename(filePath),
    data: buffer.toString("base64"),
    ...(contentType ? { contentType } : {}),
  };
};

/**
 * @description Recursively collects every file under a directory
 * @summary Depth-first walk returning all file paths, optionally skipping
 * step-keyed directories and excluded file names
 * @param {string} directory the directory to walk
 * @param {object} [options] collection options
 * @param {boolean} [options.skipStepDirs] skip directories whose name
 * matches {@link STEP_KEY_PATTERN}
 * @param {string[]} [options.excludeFileNames] file names to skip
 * @param {boolean} [options.excludeVersionedResponseFiles] skip versioned response artifacts
 * @param {boolean} [options.skipDotEntries] skip dot-prefixed files and
 * directories
 * @return {string[]} the collected file paths
 * @memberOf module:for-testing
 */
export const collectFiles = (
  directory: string,
  options?: {
    skipStepDirs?: boolean;
    excludeFileNames?: string[];
    excludeVersionedResponseFiles?: boolean;
    skipDotEntries?: boolean;
  }
): string[] => {
  const files: string[] = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (options?.skipDotEntries && entry.name.startsWith(".")) continue;
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (options?.skipStepDirs && STEP_KEY_PATTERN.test(entry.name)) continue;
      files.push(...collectFiles(entryPath, options));
      continue;
    }

    if (entry.isFile()) {
      if (
        options?.excludeFileNames?.includes(entry.name) ||
        (options?.excludeVersionedResponseFiles && isResponseFilename(entry.name))
      ) continue;
      files.push(entryPath);
    }
  }
  return files;
};

/**
 * @description Warns about every dotfile nested under a directory
 * @summary Depth-first walk emitting one warning per file found below a
 * skipped dot-directory
 * @param {string} directory the skipped dot-directory
 */
const warnSkippedDotContents = (directory: string): void => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      warnSkippedDotContents(entryPath);
      continue;
    }
    if (entry.isFile()) {
      console.warn(`⚠️ Skipping dotfile evidence ${entryPath}.`);
    }
  }
};

/**
 * @description Warns about dot-prefixed entries excluded from evidence
 * collection
 * @summary Depth-first walk emitting one warning per dotfile and, for
 * dot-directories, one warning plus the nested contents via
 * {@link warnSkippedDotContents}
 * @param {string} directory the evidence root to inspect
 */
const warnSkippedDotEntries = (directory: string): void => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.name.startsWith(".")) {
      if (entry.isDirectory()) {
        console.warn(`⚠️ Skipping dot-directory evidence ${entryPath}.`);
        warnSkippedDotContents(entryPath);
      } else if (entry.isFile()) {
        console.warn(`⚠️ Skipping dotfile evidence ${entryPath}.`);
      }
      continue;
    }
    if (entry.isDirectory()) warnSkippedDotEntries(entryPath);
  }
};

/**
 * @description Collects a directory's contents into evidence attachments
 * @summary Returns an empty array when the path is missing or not a
 * directory. Collection is hardened before upload: dot-prefixed entries are
 * excluded (with a warning via {@link warnSkippedDotEntries}), only
 * extensions in {@link EVIDENCE_ALLOWED_EXTENSIONS} are accepted, and files
 * beyond {@link EVIDENCE_MAX_FILE_BYTES} or pushing the run past
 * {@link EVIDENCE_MAX_TOTAL_BYTES} are skipped with a warning instead of
 * aborting the teardown
 * @param {string} dirPath the evidence directory
 * @param {object} [options] options forwarded to {@link collectFiles}
 * @param {boolean} [options.skipStepDirs] skip step-keyed directories
 * @param {string[]} [options.excludeFileNames] file names to skip
 * @param {boolean} [options.excludeVersionedResponseFiles] skip response JSON artifacts
 * @return {Array<EvidenceAttachment>} the collected attachments
 * @memberOf module:for-testing
 */
export const collectEvidenceFromDir = (
  dirPath: string,
  options?: {
    skipStepDirs?: boolean;
    excludeFileNames?: string[];
    excludeVersionedResponseFiles?: boolean;
  }
): EvidenceAttachment[] => {
  if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) return [];

  warnSkippedDotEntries(dirPath);

  const allowed = new Set(EVIDENCE_ALLOWED_EXTENSIONS);
  const candidates = collectFiles(dirPath, {
    ...options,
    skipDotEntries: true,
  });
  const evidence: EvidenceAttachment[] = [];
  let totalBytes = 0;
  let totalCapWarned = false;

  for (const filePath of candidates) {
    const fileName = path.basename(filePath);
    if (fileName.startsWith(".")) {
      console.warn(`⚠️ Skipping dotfile evidence ${filePath}.`);
      continue;
    }

    const extension = path.extname(fileName).toLowerCase();
    if (!allowed.has(extension)) {
      console.warn(
        `⚠️ Skipping evidence ${filePath}: extension "${extension || "(none)"}" is not allowlisted.`
      );
      continue;
    }

    let size: number;
    try {
      size = fs.statSync(filePath).size;
    } catch (error: unknown) {
      console.warn(
        `⚠️ Skipping evidence ${filePath}: ${error instanceof Error ? error.message : String(error)}`
      );
      continue;
    }

    if (size > EVIDENCE_MAX_FILE_BYTES) {
      console.warn(
        `⚠️ Skipping evidence ${filePath}: ${size} bytes exceeds the ${EVIDENCE_MAX_FILE_BYTES}-byte per-file limit.`
      );
      continue;
    }

    if (totalBytes + size > EVIDENCE_MAX_TOTAL_BYTES) {
      if (!totalCapWarned) {
        console.warn(
          `⚠️ Skipping further evidence: the ${EVIDENCE_MAX_TOTAL_BYTES}-byte per-run limit was reached.`
        );
        totalCapWarned = true;
      }
      continue;
    }

    try {
      evidence.push(createEvidenceFromFile(filePath));
      totalBytes += size;
    } catch (error: unknown) {
      console.warn(
        `⚠️ Skipping evidence ${filePath}: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  return evidence;
};

/**
 * @description Reads a step's response JSON artifact, when present
 * @summary Parses the newest versioned response file in an evidence directory and
 * returns its lowercased `status` and `report` text; unparsable or empty
 * files are skipped with a warning
 * @param {string} dirPath the evidence directory possibly holding a
 * {@link RESPONSE_FILENAME} file
 * @return {ResponseDetails | null} the parsed details, or null when absent
 * or invalid
 * @memberOf module:for-testing
 */
export const readStepResponseFromDir = (
  dirPath: string
): ResponseDetails | null => {
  if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) {
    return null;
  }

  const responseFiles = fs
    .readdirSync(dirPath)
    .filter(isResponseFilename)
    .sort((left, right) => {
      const version = (name: string) =>
        Number(name.match(/_v(\d+)\.json$/i)?.[1] || 1);
      return version(right) - version(left);
    });
  const responsePath = path.join(
    dirPath,
    responseFiles[0] || RESPONSE_FILENAME
  );
  if (!fs.existsSync(responsePath) || !fs.statSync(responsePath).isFile()) {
    return null;
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(responsePath, "utf8"));
    const status =
      typeof parsed?.status === "string" && parsed.status.trim()
        ? parsed.status.trim().toLowerCase()
        : null;
    const report =
      typeof parsed?.report === "string" && parsed.report.trim()
        ? parsed.report.trim()
        : "";

    if (!status && !report) return null;
    return { status, report };
  } catch (error: unknown) {
    console.warn(
      `⚠️ Failed to parse ${responsePath}; skipping response enrichment. ${
        error instanceof Error ? error.message : String(error)
      }`
    );
    return null;
  }
};

/**
 * @description Builds the evidence catalog for an evidence root directory
 * @summary Walks the evidence tree, groups attachments by test key and
 * execution item (step/precondition), and records per-item and direct
 * response details. Dot-prefixed directories and directories named
 * `jest-html-reporters-temp` are ignored; a missing or non-directory root
 * yields an empty catalog with a warning
 * @param {string} assetsRoot the evidence root (default
 * {@link DEFAULT_ASSETS_PATH})
 * @return {Map<string, EvidenceBucket>} evidence buckets by test key
 * @memberOf module:for-testing
 */
export const buildAssetBuckets = (
  assetsRoot: string
): Map<string, EvidenceBucket> => {
  const catalog = new Map<string, EvidenceBucket>();

  if (!fs.existsSync(assetsRoot)) {
    console.warn(
      `⚠️ Asset path ${assetsRoot} does not exist; skipping evidence enrichment.`
    );
    return catalog;
  }

  if (!fs.statSync(assetsRoot).isDirectory()) {
    console.warn(
      `⚠️ Asset path ${assetsRoot} is not a directory; skipping evidence enrichment.`
    );
    return catalog;
  }

  const visitDirectory = (directoryPath: string): void => {
    for (const entry of fs.readdirSync(directoryPath, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;

      const entryName = entry.name;
      if (entryName.startsWith(".")) continue;
      if (entryName === "jest-html-reporters-temp") continue;

      const entryPath = path.join(directoryPath, entryName);
      const testMatch = entryName.match(TEST_KEY_PATTERN);

      if (!testMatch) {
        visitDirectory(entryPath);
        continue;
      }

      const testKey = testMatch[0].toUpperCase();
      const bucket: EvidenceBucket = catalog.get(testKey) ?? ({
        general: [],
        steps: new Map<string, EvidenceAttachment[]>(),
        preconditions: new Map<string, EvidenceAttachment[]>(),
        responses: new Map<string, ResponseDetails>(),
        preconditionResponses: new Map<string, ResponseDetails>(),
        directResponse: null,
      } as EvidenceBucket);
      catalog.set(testKey, bucket);

      const executionItem = extractExecutionItem(entryName);
      const evidence = collectEvidenceFromDir(entryPath, {
        excludeFileNames: [RESPONSE_FILENAME],
        excludeVersionedResponseFiles: true,
      });
      const responseDetails = readStepResponseFromDir(entryPath);

      if (executionItem && responseDetails) {
        if (executionItem.kind === "step") {
          bucket.responses.set(executionItem.key, responseDetails);
        } else {
          bucket.preconditionResponses.set(executionItem.key, responseDetails);
        }
      } else if (responseDetails) {
        bucket.directResponse = responseDetails;
      }

      if (!evidence.length) continue;

      if (executionItem) {
        const targetBucket =
          executionItem.kind === "step" ? bucket.steps : bucket.preconditions;
        const existing = targetBucket.get(executionItem.key) || [];
        targetBucket.set(executionItem.key, [...existing, ...evidence]);
        continue;
      }

      bucket.general.push(...evidence);
    }
  };

  visitDirectory(assetsRoot);
  return catalog;
};
