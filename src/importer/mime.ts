/**
 * @module for-testing/importer/mime
 * @description Extension-to-MIME-type lookup used when building evidence attachments.
 */
/**
 * @description Maps evidence file extensions to their MIME content types
 * @summary Internal lookup used when building evidence attachments so uploaded files carry a
 * meaningful `contentType`
 * @constant MIME_MAP
 * @memberOf module:for-testing
 */
export const MIME_MAP: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
  ".txt": "text/plain",
  ".log": "text/plain",
  ".json": "application/json",
  ".pdf": "application/pdf",
  ".zip": "application/zip",
};
