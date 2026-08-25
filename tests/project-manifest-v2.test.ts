import assert from "node:assert/strict";
import test from "node:test";
import { decodeProjectManifestV2, encodeProjectManifestV2, validateProjectManifestV2 } from "../src/project/project-manifest-v2.ts";
const ids = ["01890f70-7b2c-7cc8-98c4-dc0c0c07398f", "01890f71-7b2c-7cc8-98c4-dc0c0c07398f",
    "01890f72-7b2c-7cc8-98c4-dc0c0c07398f", "a".repeat(32), "items"];
const manifest = () => ({ magic: "AXIOM_MANIFEST", schemaVersion: 2, projectId: ids[0], projectRevision: 4,
    game: { rootIds: [{ kind: "game-document", value: ids[1] }] },
    scene: { rootIds: [{ kind: "scene", value: ids[2] }] }, asset: { rootIds: [{ kind: "asset", value: ids[3] }] },
    data: { rootIds: [{ kind: "data-schema", value: ids[4] }] },
    blobAuthority: { algorithm: "sha256", blobIds: ["a".repeat(64)], totalBytes: 42 },
    buildSettings: { target: "web", entryGameId: ids[1], startSceneId: ids[2], capabilityLock: [
            { contractId: "AX-WLD-001", version: "1.0.0", evidenceHash: "d".repeat(64) }
        ], quality: "balanced", offline: true },
    migration: { sourceSchemaVersion: 2, sourceHash: null, migratedAtRevision: 0 },
    referenceClosure: { digest: "c".repeat(64), domainRevisions: { game: 1, scene: 2, asset: 3, data: 4 } } });
test("AX-PRJ-127–129 round-trip the four-domain project manifest canonically", () => {
    const validated = validateProjectManifestV2(manifest()), bytes = encodeProjectManifestV2(validated);
    assert.deepEqual(decodeProjectManifestV2(bytes), validated);
    assert.ok(Object.isFrozen(validated.asset.rootIds));
});
test("AX-PRJ-127 owns blob, build, and migration authority", () => {
    const value = validateProjectManifestV2(manifest());
    assert.ok(Object.isFrozen(value.blobAuthority.blobIds));
    assert.ok(Object.isFrozen(value.buildSettings.capabilityLock));
    assert.throws(() => validateProjectManifestV2({ ...manifest(), blobAuthority: {
            algorithm: "sha256", blobIds: ["b".repeat(64), "a".repeat(64)], totalBytes: 42
        } }), /canonical/u);
    assert.throws(() => validateProjectManifestV2({ ...manifest(), buildSettings: {
            target: "web", entryGameId: ids[2], startSceneId: ids[2], capabilityLock: [],
            quality: "balanced", offline: true
        } }), /build settings/u);
    assert.throws(() => validateProjectManifestV2({ ...manifest(), buildSettings: { ...manifest().buildSettings,
            startSceneId: ids[1] } }), /build settings/u);
    assert.throws(() => validateProjectManifestV2({ ...manifest(), buildSettings: { ...manifest().buildSettings,
            capabilityLock: [{ contractId: "AX-WLD-001", version: "1.0.0", evidenceHash: "d".repeat(64) },
                { contractId: "AX-WLD-001", version: "1.0.1", evidenceHash: "e".repeat(64) }] } }), /duplicated/u);
    assert.throws(() => validateProjectManifestV2({ ...manifest(), migration: {
            sourceSchemaVersion: 1, sourceHash: null, migratedAtRevision: 0
        } }), /migration metadata/u);
    assert.throws(() => validateProjectManifestV2({ ...manifest(), referenceClosure: {
            digest: "c".repeat(64), domainRevisions: { game: 1, scene: 5, asset: 3, data: 4 }
        } }), /reference closure/u);
});
test("AX-PRJ-127 rejects cross-domain duplicate identity and unknown fields", () => {
    const duplicate = manifest();
    duplicate.data.rootIds = [{ kind: "data-schema", value: ids[3] }];
    assert.throws(() => validateProjectManifestV2(duplicate), /duplicated/u);
    assert.throws(() => validateProjectManifestV2({ ...manifest(), worlds: {} }), /fields/u);
    assert.throws(() => validateProjectManifestV2({ ...manifest(), game: {
            rootIds: [{ kind: "game-document", value: ids[0] }]
        },
        buildSettings: { target: "web", entryGameId: ids[0], startSceneId: ids[2], capabilityLock: [],
            quality: "balanced", offline: true } }), /duplicated/u);
    assert.throws(() => validateProjectManifestV2({ ...manifest(), asset: {
            rootIds: [{ kind: "scene", value: ids[2] }]
        } }), /asset manifest root/u);
});
