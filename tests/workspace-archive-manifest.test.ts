import test from "node:test";
import assert from "node:assert/strict";
import { createWorkspaceArchiveManifest, decodeWorkspaceArchiveManifest, encodeWorkspaceArchiveManifest, prepareWorkspaceArchiveTransfer,
verifyWorkspaceArchiveEntry, type ArchivePathObservation, type WorkspaceArchiveEntry } from "../src/project/workspace-archive-manifest.ts";
const HASH = "a".repeat(64), createdAt = "2026-08-23T00:00:00.000Z";
const entry = (overrides: Partial<WorkspaceArchiveEntry> = {}): WorkspaceArchiveEntry => Object.freeze({
    id: "cache", originalPath: ".cache", archivedPath: "Archive/2026-08-23/cache", kind: "recoverable",
    fileCount: 2, byteLength: 9, aggregateSha256: HASH, reason: "Unused generated cache.", ...overrides
});
const seen = (path: string, exists: boolean, hash: string | null = exists ?
    HASH : null): ArchivePathObservation => Object.freeze({ path, exists, fileCount: exists ? 2 : 0, byteLength: exists ? 9 : 0, aggregateSha256: hash });
test("AX-PRJ-130–132 own, sort, and canonically round-trip archive manifests", () => {
    const manifest = createWorkspaceArchiveManifest(createdAt, Object.freeze([
        entry({ id: "z-cache", originalPath: ".z-cache", archivedPath: "Archive/z" }), entry()
    ]));
    assert.deepEqual(manifest.entries.map(value => value.id), ["cache", "z-cache"]);
    const bytes = encodeWorkspaceArchiveManifest(manifest);
    assert.deepEqual(decodeWorkspaceArchiveManifest(bytes), manifest);
    const padded = new Uint8Array(bytes.length + 1);
    padded.set(bytes);
    padded[padded.length - 1] = 32;
    assert.throws(() => decodeWorkspaceArchiveManifest(padded), /JSON|canonical/u);
});
test("AX-PRJ-133 distinguishes exact archived/original, conflict, missing, and corruption states", () => {
    const manifest = createWorkspaceArchiveManifest(createdAt, Object.freeze([entry()]));
    assert.equal(verifyWorkspaceArchiveEntry(manifest, "cache", seen(".cache", false), seen("Archive/2026-08-23/cache", true)).state, "archived");
    assert.equal(verifyWorkspaceArchiveEntry(manifest, "cache", seen(".cache", true), seen("Archive/2026-08-23/cache", false)).state, "original");
    assert.equal(verifyWorkspaceArchiveEntry(manifest, "cache", seen(".cache", true), seen("Archive/2026-08-23/cache", true)).state, "conflict");
    assert.equal(verifyWorkspaceArchiveEntry(manifest, "cache", seen(".cache", false), seen("Archive/2026-08-23/cache", false)).state, "missing");
    assert.equal(verifyWorkspaceArchiveEntry(manifest,
    "cache", seen(".cache", false), seen("Archive/2026-08-23/cache", true, "b".repeat(64))).state, "corrupt");
});
test("AX-PRJ-134 prepares only exact no-overwrite reversible transfers", () => {
    const manifest = createWorkspaceArchiveManifest(createdAt, Object.freeze([entry()]));
    const restore = prepareWorkspaceArchiveTransfer(manifest, "cache", "restore", seen(".cache", false), seen("Archive/2026-08-23/cache", true));
    assert.deepEqual({ source: restore.sourcePath, destination: restore.destinationPath }, { source: "Archive/2026-08-23/cache", destination: ".cache" });
    assert.throws(() => prepareWorkspaceArchiveTransfer(manifest,
    "cache", "restore", seen(".cache", true), seen("Archive/2026-08-23/cache", true)), /exact archived state/u);
    assert.throws(() => prepareWorkspaceArchiveTransfer(manifest,
    "cache", "archive", seen(".cache", false), seen("Archive/2026-08-23/cache", true)), /exact original state/u);
});
test("AX-PRJ-130/133 retain unknown-origin entries honestly as non-restorable evidence", () => {
    const evidence = entry({ id: "empty", originalPath: null, archivedPath: "Archive/empty", kind: "evidence-only",
        fileCount: 0, byteLength: 0, aggregateSha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855" });
    const manifest = createWorkspaceArchiveManifest(createdAt, Object.freeze([evidence]));
    const observation = Object.freeze({ path: "Archive/empty", exists: true, fileCount: 0, byteLength: 0,
        aggregateSha256: evidence.aggregateSha256 });
    const report = verifyWorkspaceArchiveEntry(manifest, "empty", null, observation);
    assert.equal(report.state, "evidence-only");
    assert.equal(report.restorable, false);
    assert.throws(() => prepareWorkspaceArchiveTransfer(manifest, "empty",
    "restore", Object.freeze({ path: "unused", exists: false, fileCount: 0, byteLength: 0, aggregateSha256: null }), observation), /not recoverable/u);
});
test("AX-PRJ-130 rejects traversal, mutable inputs, duplicate paths, and dishonest recovery claims", () => {
    assert.throws(() => createWorkspaceArchiveManifest(createdAt, [entry()]), /input/u);
    assert.throws(() => createWorkspaceArchiveManifest(createdAt, Object.freeze([entry({ originalPath: "../escape" })])), /path/u);
    assert.throws(() => createWorkspaceArchiveManifest(createdAt, Object.freeze([entry(), entry({ id: "other" })])), /duplicate/u);
    assert.throws(() => createWorkspaceArchiveManifest(createdAt, Object.freeze([entry({ kind: "evidence-only" })])), /invalid/u);
});
