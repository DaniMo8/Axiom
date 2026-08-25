import assert from "node:assert/strict";
import test from "node:test";
import { copyProjectBlob, createProjectBlobStore, destroyProjectBlobStore, publishProjectBlob } from "../src/project/project-blob-store.ts";
import { validateProjectEnvelope } from "../src/project/project-envelope.ts";
import { createProjectV1MigrationPlan } from "../src/project/project-v1-migration-plan.ts";
import { createProjectReferenceClosure } from "../src/project/project-reference-closure.ts";
import { finalizeProjectPackageV2 } from "../src/project/project-package-v2.ts";
import { decodeProjectBundleV2, encodeProjectBundleV2, hasProjectBundleV2Magic } from "../src/project/project-bundle-v2.ts";
import { readProjectDocumentDual } from "../src/project/project-dual-read.ts";
const hash = async (bytes: Uint8Array) => crypto.subtle
    .digest("SHA-256", bytes.slice().buffer as ArrayBuffer), ids = Array.from({ length: 3 }, (_, index) => `01890f7${index}-7b2c-7cc8-98c4-dc0c0c07398f`);
test("AX-PRJ-150–152 round-trip a blobful v2 package with exact storage binding", async () => {
    const blob = new TextEncoder()
        .encode("owned source bytes"), digestBytes = new Uint8Array(await hash(blob)), digest = Array.from(digestBytes, value => value.toString(16)
        .padStart(2, "0")).join(""), source = validateProjectEnvelope({ magic: "AXIOM_PROJECT", schemaVersion: 1, projectId: ids[0], revision: 1,
        worlds: [], assets: [{ id: ids[1], name: "Source", kind: "binary", payload: { blobSha256: digest } }],
        scenes: [], gameplay: [], data: [], extensions: {},
        blobs: [{ sha256: digest, byteLength: blob.length, mime: "application/octet-stream" }] }),
        plan = await createProjectV1MigrationPlan(source, hash), resources = Object.freeze(plan.documents.map(document => Object.freeze({ id: document
            .id, revision: 1 }))), closure = await createProjectReferenceClosure(Object.freeze({ game: 1, scene: 1, asset: 1, data: 1 }), resources,
            Object.freeze([]), hash), packageV2 = await finalizeProjectPackageV2(plan, closure, Object.freeze({ target: "web", entryGameId: null,
        startSceneId: null, capabilityLock: Object.freeze([]),
        quality: "balanced", offline: true }), hash), store = createProjectBlobStore(2, 1024);
    await publishProjectBlob(store, store.generation, blob, "application/octet-stream", hash);
    const bytes = await encodeProjectBundleV2(packageV2, store, store.generation, hash);
    assert.equal(hasProjectBundleV2Magic(bytes), true);
    const reopened = await decodeProjectBundleV2(bytes, hash);
    assert.deepEqual(copyProjectBlob(reopened.blobs, digest), blob);
    assert.deepEqual(reopened.packageV2, packageV2);
    const normalized = await readProjectDocumentDual(bytes, hash);
    assert.equal(normalized.sourceSchemaVersion, 2);
    assert.deepEqual(normalized.blobs, plan.blobs);
    destroyProjectBlobStore(store);
    destroyProjectBlobStore(reopened.blobs);
});
test("AX-PRJ-151 rejects incomplete stores and AX-PRJ-152 rejects corrupt blob bytes", async () => {
    const blob = new Uint8Array([1, 2, 3]), digestBytes = new Uint8Array(await hash(blob)),
    digest = Array.from(digestBytes, value => value.toString(16).padStart(2, "0")).join(""), source = validateProjectEnvelope({
        magic: "AXIOM_PROJECT", schemaVersion: 1, projectId: ids[0], revision: 0, worlds: [], assets: [], scenes: [],
        gameplay: [], data: [], extensions: {}, blobs: [{ sha256: digest, byteLength: 3, mime: "application/octet-stream" }]
    }), plan = await createProjectV1MigrationPlan(source,
    hash), closure = await createProjectReferenceClosure(Object.freeze({ game: 0, scene: 0, asset: 0, data: 0 }), Object
        .freeze([]), Object.freeze([]), hash), packageV2 = await finalizeProjectPackageV2(plan, closure, Object.freeze({ target: "web", entryGameId: null,
        startSceneId: null, capabilityLock: Object.freeze([]),
        quality: "low", offline: true }), hash), empty = createProjectBlobStore(1, 128);
    await assert.rejects(encodeProjectBundleV2(packageV2, empty, empty.generation, hash), /incomplete/u);
    await publishProjectBlob(empty, empty.generation, blob, "application/octet-stream", hash);
    const bytes = await encodeProjectBundleV2(packageV2, empty, empty.generation, hash);
    bytes[bytes.length - 8] ^= 1;
    await assert.rejects(decodeProjectBundleV2(bytes, hash), /digest/u);
    destroyProjectBlobStore(empty);
});
