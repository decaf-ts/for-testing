/**
 * @module for-testing/importer/types
 * @description Shared types for the JUnit/evidence importer and Xray/AgileTest payload builders.
 */
/**
 * @description A single base64-encoded evidence file ready for upload
 * @summary Attachment structure shared by the Xray and AgileTest import
 * payloads
 * @typedef {Object} EvidenceAttachment
 * @property {string} filename the attachment file name
 * @property {string} data the file contents, base64-encoded
 * @property {string} [contentType] the MIME type, when known from
 * {@link MIME_MAP}
 * @memberOf module:for-testing
 */
export type EvidenceAttachment = {
  filename: string;
  data: string;
  contentType?: string;
};

/**
 * @description Status and report parsed from a step's `response.json`
 * @summary Optional enrichment applied to a step or precondition's actual
 * result
 * @typedef {Object} ResponseDetails
 * @property {string | null} status the reported status, lowercased; null
 * when absent
 * @property {string} report the reported free-form text
 * @memberOf module:for-testing
 */
export type ResponseDetails = {
  status: string | null;
  report: string;
};

/**
 * @description The execution item (step or precondition) a JUnit entry or
 * evidence directory belongs to, or null for the test itself
 * @summary Discriminated union produced by {@link extractExecutionItem}
 * @typedef {Object} ExecutionItem
 * @property {"step" | "precondition" | null} kind the item kind, or null
 * when the value references the test as a whole
 * @property {string} key the step/precondition key (e.g. `STEP-001` or a
 * jira key)
 * @memberOf module:for-testing
 */
export type ExecutionItem =
  | { kind: "step"; key: string }
  | { kind: "precondition"; key: string }
  | null;

/**
 * @description Aggregated result of one test key, merging its own outcome
 * with those of its steps and preconditions
 * @summary Provider-agnostic test-case model built by
 * {@link parseJunitFile} and uploaded by the Xray and AgileTest teardowns
 * @typedef {Object} ParsedTestCase
 * @property {string} testKey the test key (e.g. `PTP-123`)
 * @property {"PASSED" | "FAILED" | "TODO"} status the aggregated status
 * @property {string} comment the test-level comment
 * @property {string} actualResult the test-level actual result
 * @property {Array<EvidenceAttachment>} [evidence] test-level evidence
 * attachments
 * @property {Array<ParsedStep>} steps the parsed step results
 * @property {Array<ParsedPrecondition>} preconditions the parsed
 * precondition results
 * @memberOf module:for-testing
 */
export type ParsedTestCase = {
  testKey: string;
  status: "PASSED" | "FAILED" | "TODO";
  comment: string;
  actualResult: string;
  evidence?: EvidenceAttachment[];
  steps: ParsedStep[];
  preconditions: ParsedPrecondition[];
};

/**
 * @description Result of a single step execution
 * @summary Step-level outcome carrying its key, status, comment, actual
 * result and evidences
 * @typedef {Object} ParsedStep
 * @property {string} key the step key (e.g. `STEP-001`)
 * @property {"PASSED" | "FAILED" | "TODO"} status the step status
 * @property {string} comment the step comment
 * @property {string} actualResult the step actual result
 * @property {Array<EvidenceAttachment>} [evidences] step-level evidence
 * attachments
 * @memberOf module:for-testing
 */
export type ParsedStep = {
  key: string;
  status: "PASSED" | "FAILED" | "TODO";
  comment: string;
  actualResult: string;
  evidences?: EvidenceAttachment[];
};

/**
 * @description Result of a single precondition execution
 * @summary Alias of {@link ParsedStep}: preconditions share the step
 * result shape
 * @typedef {ParsedStep} ParsedPrecondition
 * @memberOf module:for-testing
 */
export type ParsedPrecondition = ParsedStep;

/**
 * @description Evidence catalog gathered for one test key
 * @summary Maps an evidence directory tree to general attachments,
 * per-step/per-precondition attachments and per-item response details
 * @typedef {Object} EvidenceBucket
 * @property {Array<EvidenceAttachment>} general attachments not tied to a
 * specific step or precondition
 * @property {Map<string, Array<EvidenceAttachment>>} steps attachments by
 * step key
 * @property {Map<string, Array<EvidenceAttachment>>} preconditions
 * attachments by precondition key
 * @property {Map<string, ResponseDetails>} responses response details by
 * step key
 * @property {Map<string, ResponseDetails>} preconditionResponses response
 * details by precondition key
 * @property {ResponseDetails | null} directResponse response details for
 * the test itself, when present
 * @memberOf module:for-testing
 */
export type EvidenceBucket = {
  general: EvidenceAttachment[];
  steps: Map<string, EvidenceAttachment[]>;
  preconditions: Map<string, EvidenceAttachment[]>;
  responses: Map<string, ResponseDetails>;
  preconditionResponses: Map<string, ResponseDetails>;
  directResponse: ResponseDetails | null;
};

/**
 * @description Outcome of one JUnit entry before it is folded into its
 * owning test case
 * @summary Intermediate result carrying status, comment and actual result
 * @typedef {Object} ExecutionResult
 * @property {"PASSED" | "FAILED" | "TODO"} status the mapped status
 * @property {string} comment the entry comment
 * @property {string} actualResult the entry actual result
 * @property {Array<EvidenceAttachment>} [evidences] evidence attachments
 * resolved for the entry
 * @memberOf module:for-testing
 */
export type ExecutionResult = {
  status: "PASSED" | "FAILED" | "TODO";
  comment: string;
  actualResult: string;
  evidences?: EvidenceAttachment[];
};
