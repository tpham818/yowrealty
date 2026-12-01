import "server-only";

/**
 * Server-side derivative generation for one uploaded photo (YOW-0015).
 *
 * The implementation lives in `photo-processing.ts` so the offline fixture
 * importer can reuse it from a CLI. This module keeps the server-only guard for
 * the application import path.
 */
export * from "./photo-processing";
