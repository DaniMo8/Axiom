import assert from "node:assert/strict";
import test from "node:test";
import { compileGameIr, decodeGameIr, encodeGameIr } from "../src/project/compiled-game-ir.ts";
import { createProjectReferenceClosure } from "../src/project/project-reference-closure.ts";
const hash
= async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer), gameId = "01890f70-7b2c-7cc8-98c4-dc0c0c07398f",
sceneId = "01890f71-7b2c-7cc8-98c4-dc0c0c07398f", assetId = "a".repeat(32), projectId = "01890f72-7b2c-7cc8-98c4-dc0c0c07398f";
const game = Object.freeze({ kind: "game-document" as const, value: gameId }), scene = Object.freeze({ kind:
"scene" as const, value: sceneId }), asset = Object.freeze({ kind: "asset" as const, value: assetId }), documents = Object.freeze([Object.freeze({
        sourceSection: "gameplay" as const, sourceIndex: 0, id: game, name: "Game", kind: "game", payload: Object.freeze({ startSceneId: sceneId }),
        payloadHash: "a".repeat(64)
    }), Object.freeze({ sourceSection: "scenes" as const, sourceIndex: 0, id: scene, name: "Scene", kind: "scene",
        payload: Object.freeze({ roots: Object.freeze([]) }), payloadHash: "b".repeat(64) }), Object.freeze({
        sourceSection: "assets" as const, sourceIndex: 0, id: asset, name: "Unused", kind: "model",
        payload: Object.freeze({}), payloadHash: "c".repeat(64)
    })]), normalized = Object.freeze({ format: "AXNORMALPROJECT1" as const, sourceSchemaVersion: 2 as const, projectId, projectRevision: 1,
    documents, extensions: Object.freeze({}), blobs: Object.freeze([]), migrationSourceHash: "d".repeat(64), inputHash: "e".repeat(64) });
test("AX-PRJ-158–160 compile only reachable documents and round-trip canonical standalone IR", async () => {
    const resources
    = Object.freeze(documents.map(document => Object.freeze({ id: document.id, revision: 1 }))), closure = await createProjectReferenceClosure(Object
        .freeze({ game: 1, scene: 1, asset: 1, data: 1 }), resources, Object.freeze([Object.freeze({ source: game, target:
        scene, fieldPath: "/startSceneId" })]), hash), settings = Object.freeze({ target: "web" as const, entryGameId: gameId, startSceneId: sceneId,
        capabilityLock: Object.freeze([Object.freeze({ contractId: "AX-SEL-001", version: "1.0.0",
                evidenceHash: "f".repeat(64) })]),
        quality: "balanced" as const, offline: true }), evidence = Object.freeze([Object.freeze({ contractId: "AX-SEL-001", version: "1.0.0",
            evidenceHash: "f".repeat(64), approvalStatus: "APPROVED" as const })]),
            ir = await compileGameIr(normalized, closure, settings, evidence, hash), reopened = await decodeGameIr(encodeGameIr(ir), hash);
    assert.deepEqual(reopened, ir);
    assert.equal(ir.documents.length, 2);
    assert.ok(ir.documents.every(value => value.id.value !== assetId));
    assert.ok(Object.isFrozen(reopened.documents));
    assert.ok(Object.isFrozen(reopened.documents[0]?.payload));
    assert.deepEqual(ir.capabilities, [{ contractId: "AX-SEL-001", version: "1.0.0", evidenceHash: "f".repeat(64) }]);
});
test("AX-PRJ-158 rejects unreachable entry scenes and malformed capability locks", async () => {
    const resources = Object.freeze(documents.map(document => Object.freeze({ id: document.id, revision:
    1 }))), closure = await createProjectReferenceClosure(Object.freeze({ game: 1, scene: 1, asset: 1, data: 1 }), resources, Object.freeze([]), hash);
    const empty = Object.freeze({ target: "web" as const, entryGameId: gameId, startSceneId: sceneId,
        capabilityLock: Object.freeze([]), quality: "balanced" as const, offline: true });
    await assert.rejects(compileGameIr(normalized, closure, empty, Object.freeze([]), hash), /unreachable/u);
    const locked = Object.freeze({ ...empty, capabilityLock: Object.freeze([Object.freeze({ contractId: "AX-SEL-001",
                version: "1.0.0", evidenceHash: "f".repeat(64) })]) });
    await assert.rejects(compileGameIr(normalized, closure, locked, Object.freeze([]), hash), /mismatched/u);
    await assert.rejects(compileGameIr(normalized, closure, locked, Object.freeze([Object.freeze({ contractId: "AX-SEL-001",
            version: "1.0.0", evidenceHash: "e".repeat(64), approvalStatus: "APPROVED" as const })]), hash), /exact approved/u);
});
