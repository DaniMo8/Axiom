import assert from "node:assert/strict";
import test from "node:test";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
import { createProjectReferenceClosure } from "../src/project/project-reference-closure.ts";
import { decodeProjectPackageV2, encodeProjectPackageV2, finalizeProjectPackageV2 } from "../src/project/project-package-v2.ts";
const hash = async (bytes: Uint8Array) => crypto.subtle
    .digest("SHA-256", bytes.slice().buffer as ArrayBuffer), ids = Array.from({ length: 5 }, (_, index) => `01890f7${index}-7b2c-7cc8-98c4-dc0c0c07398f`);
const source = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId: ids[0], revision: 2,
    worlds: [], assets: [{ id: ids[1], name: "Ship", kind: "model", payload: { source: "ship.glb" } }],
    scenes: [{ id: ids[2], name: "Start", kind: "scene", payload: { roots: [] } }],
    gameplay: [{ id: ids[3], name: "Game", kind: "game", payload: { startSceneId: ids[2] } }],
    data: [{ id: ids[4], name: "Items", kind: "schema", payload: { rows: [] } }],
    extensions: { "axiom.project": { name: "V2" } }, blobs: [] });
test("AX-PRJ-145–147 finalize and independently reopen a complete v2 source package", async () => {
    const plan = await createProjectV1MigrationPlan(source,
    hash), resources = Object.freeze(plan.documents.map(document => Object.freeze({ id: document.id, revision: 2 }))), bySection
    = new Map(plan.documents.map(document => [document.sourceSection, document.id])), edge = Object.freeze({ source: bySection.get("gameplay")!,
        target:
        bySection.get("scenes")!, fieldPath: "/startSceneId" }), closure = await createProjectReferenceClosure(Object.freeze({ game: 2, scene:
        2, asset: 2, data: 2 }), resources, Object.freeze([edge]), hash), settings = Object.freeze({ target: "web" as const, entryGameId: ids[3],
        startSceneId:
        ids[2], capabilityLock: Object.freeze([]), quality: "balanced" as const, offline: true }), packageV2 = await finalizeProjectPackageV2(plan,
        closure, settings, hash), bytes = await encodeProjectPackageV2(packageV2, hash), reopened = await decodeProjectPackageV2(bytes, hash);
    assert.deepEqual(reopened, packageV2);
    assert.equal(reopened.manifest.referenceClosure.digest, closure.digest);
    assert.equal(reopened.migrationPlan.documents[0]?.payloadHash.length, 64);
});
test("AX-PRJ-145 rejects incomplete closure and AX-PRJ-147 rejects altered bytes", async () => {
    const plan = await createProjectV1MigrationPlan(source, hash), partial = Object.freeze(plan.documents.slice(1).map(document =>
    Object.freeze({ id: document.id, revision: 2 }))), closure = await createProjectReferenceClosure(Object.freeze({ game: 2, scene: 2, asset:
    2, data: 2 }), partial, Object.freeze([]), hash), settings = Object.freeze({ target: "web" as const, entryGameId: ids[3], startSceneId: ids[2],
        capabilityLock: Object.freeze([]), quality: "balanced" as const, offline: true });
    await assert.rejects(finalizeProjectPackageV2(plan, closure, settings, hash), /omits/u);
    const bySection = new Map(plan.documents.map(document => [document.sourceSection, document.id])), edge = Object.freeze({ source: bySection.get("gameplay")!,
        target:
        bySection.get("scenes")!, fieldPath: "/startSceneId" }), full = await createProjectReferenceClosure(Object.freeze({ game: 2, scene:
        2, asset: 2, data: 2 }), Object.freeze(plan.documents.map(document => Object.freeze({ id: document.id, revision: 2 }))), Object.freeze([edge]),
        hash), packageV2 = await finalizeProjectPackageV2(plan, full, settings, hash), bytes = await encodeProjectPackageV2(packageV2, hash);
    await assert.rejects(decodeProjectPackageV2(new Uint8Array([...bytes, 32]), hash));
});
