import assert from "node:assert/strict";
import test from "node:test";
import { encodeProjectFile } from "../src/project/project-document.ts";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
import { createProjectReferenceClosure } from "../src/project/project-reference-closure.ts";
import { encodeProjectPackageV2, finalizeProjectPackageV2 } from "../src/project/project-package-v2.ts";
import { deriveNormalizedProjectTrace, readProjectDocumentDual } from "../src/project/project-dual-read.ts";
const hash = async (bytes: Uint8Array) => crypto.subtle
    .digest("SHA-256", bytes.slice().buffer as ArrayBuffer), ids = Array.from({ length: 4 }, (_, index) => `01890f7${index}-7b2c-7cc8-98c4-dc0c0c07398f`);
const source = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId: ids[0], revision: 1,
    worlds: [], assets: [], scenes: [{ id: ids[1], name: "Start", kind: "scene", payload: { roots: [] } }],
    gameplay: [{ id: ids[2], name: "Game", kind: "game", payload: { startSceneId: ids[1] } }],
    data: [{ id: ids[3], name: "Rules", kind: "schema", payload: { difficulty: "normal" } }],
    extensions: { "axiom.project": { name: "Parity" } }, blobs: [] });
test("AX-PRJ-148/149 dual-read v1 and v2 into identical authored traces", async () => {
    const plan = await createProjectV1MigrationPlan(source, hash), resources
    = Object.freeze(plan.documents.map(document => Object.freeze({ id: document.id, revision: 1 }))), bySection = new Map(plan.documents.map(document =>
    [document.sourceSection, document.id])), edge = Object.freeze({ source: bySection.get("gameplay")!, target: bySection.get("scenes")!,
        fieldPath:
        "/startSceneId" }), closure = await createProjectReferenceClosure(Object.freeze({ game: 1, scene: 1, asset: 1, data: 1 }), resources,
        Object.freeze([edge]), hash), packageV2 = await finalizeProjectPackageV2(plan, closure, Object.freeze({ target: "web", entryGameId: ids[2],
        startSceneId: ids[1],
        capabilityLock:
        Object.freeze([]), quality: "balanced", offline: true }), hash), v1 = await readProjectDocumentDual(encodeProjectFile(source),
        hash), v2 = await readProjectDocumentDual(await encodeProjectPackageV2(packageV2, hash), hash);
    assert.equal(v1.sourceSchemaVersion, 1);
    assert.equal(v2.sourceSchemaVersion, 2);
    assert.equal(await deriveNormalizedProjectTrace(v1, hash), await deriveNormalizedProjectTrace(v2, hash));
    assert.deepEqual(v1.documents, v2.documents);
    assert.equal(v1.migrationSourceHash, v2.migrationSourceHash);
});
test("AX-PRJ-148 rejects corrupt input without publishing a partial document", async () => {
    await assert.rejects(readProjectDocumentDual(new Uint8Array([1, 2, 3, 4]), hash));
});
