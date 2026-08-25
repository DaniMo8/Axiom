import assert from "node:assert/strict";
import test from "node:test";
import { createNormalizedProjectPlayFork,
destroyNormalizedProjectPlayFork, serviceNormalizedProjectPlayEntry } from "../src/project/project-normalized-play.ts";
const hash = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256",
bytes.slice().buffer as ArrayBuffer), gameId = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f", sceneId = "01890f71-7b2c-7cc8-98c4-dc0c0c07398f";
const normalized = Object.freeze({ format: "AXNORMALPROJECT1" as const, sourceSchemaVersion: 2 as const,
    projectId: "01890f72-7b2c-7cc8-98c4-dc0c0c07398f", projectRevision: 3,
    documents: Object.freeze([Object.freeze({ sourceSection: "gameplay" as const, sourceIndex: 0,
            id: Object.freeze({ kind: "game-document" as const, value: gameId }), name: "Game", kind: "game",
            payload: Object.freeze({ startSceneId: sceneId }), payloadHash: "a".repeat(64) }), Object.freeze({
            sourceSection: "scenes" as const, sourceIndex: 0, id: Object.freeze({ kind: "scene" as const, value: sceneId }), name: "Scene",
            kind: "scene", payload: Object.freeze({ roots: Object.freeze([]) }), payloadHash: "b".repeat(64)
        })]),
    extensions: Object.freeze({}), blobs: Object.freeze([]), migrationSourceHash: "c".repeat(64), inputHash: "d".repeat(64) });
test("AX-PRJ-155–157 launch, service once, and explicitly discard isolated normalized Play", async () => {
    const before = JSON
        .stringify(normalized), fork = await createNormalizedProjectPlayFork(normalized, gameId, hash), receipt = serviceNormalizedProjectPlayEntry(fork);
    assert.equal(receipt.entryGameKey, `game-document:${gameId}`);
    assert.equal(receipt.startSceneKey, `scene:${sceneId}`);
    assert.equal(receipt.authoredMutationCount, 0);
    assert.equal(receipt.discardRequired, true);
    assert.throws(() => serviceNormalizedProjectPlayEntry(fork), /already/u);
    destroyNormalizedProjectPlayFork(fork);
    assert.equal(fork.closed, true);
    assert.equal(JSON.stringify(normalized), before);
    assert.throws(() => serviceNormalizedProjectPlayEntry(fork), /closed/u);
});
test("AX-PRJ-155 rejects missing entry Game and start Scene", async () => {
    await assert.rejects(createNormalizedProjectPlayFork(normalized, sceneId, hash), /entry Game/u);
    const missing = Object.freeze({ ...normalized, documents: Object.freeze(normalized.documents.slice(0, 1)) });
    await assert.rejects(createNormalizedProjectPlayFork(missing, gameId, hash), /start Scene/u);
});
