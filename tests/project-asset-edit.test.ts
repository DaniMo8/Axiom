import assert from "node:assert/strict";
import test from "node:test";
import { applyProjectAssetImportEdit,
createProjectAssetImportEdit, destroyProjectAssetImportEdit, readProjectAssetImportCommand } from "../src/project/project-asset-edit.ts";
import { createNewProjectEnvelope, encodeProjectFile } from "../src/project/project-document.ts";
import { appendProjectCommand, createProjectJournal } from "../src/project/project-journal.ts";
const digest = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const projectId = "01890f3e-7b2c-7cc8-98c4-dc0c0c07398f", sceneId = "01890f3f-7b2c-7cc8-98c4-dc0c0c07398f";
const assetId = "01890f40-7b2c-7cc8-98c4-dc0c0c07398f", commandId = "01890f41-7b2c-7cc8-98c4-dc0c0c07398f";
const sourceKey = "0123456789abcdef0123456789abcdef";
const record = (sourceHash: string, artifactKey: string) => Object.freeze({ assetId: sourceKey,
    displayName: "Room Kit", kind: "model" as const, sourceHash, recipeHash: "2".repeat(64), artifactKey,
    dependencyIds: Object.freeze([]) });
test("AX-PRJ-039–042 create exact add/reimport project asset transactions", async () => {
    const base = createNewProjectEnvelope(projectId, sceneId, "Asset Project");
    const firstHash = "1".repeat(64), firstBlob = Object.freeze({ sha256: firstHash,
        byteLength: 123, mime: "model/gltf-binary" });
    const add = await createProjectAssetImportEdit(base, record(firstHash, "3".repeat(64)), firstBlob, assetId, commandId, digest);
    const added = applyProjectAssetImportEdit(add, "forward"), inverse = applyProjectAssetImportEdit(add, "inverse");
    assert.equal(added.revision, 1);
    assert.equal(added.assets.length, base.assets.length + 1);
    assert.deepEqual(added.blobs, [firstBlob]);
    assert.deepEqual(encodeProjectFile(inverse), encodeProjectFile(base));
    const entry = added.assets.find(value => value.id === assetId)!, payload = entry.payload as Record<string, unknown>;
    assert.equal(entry.id, assetId);
    assert.equal(entry.kind, "model.gltf");
    assert.equal(payload["sourceKey"], sourceKey);
    assert.equal(payload["blobSha256"], firstHash);
    const addCommand = readProjectAssetImportCommand(add);
    assert.deepEqual(addCommand.readIds, []);
    assert.deepEqual(addCommand.writeIds, [assetId]);
    const journal = createProjectJournal(projectId, 0, addCommand.previousHash, 2, 67108864);
    assert.equal(appendProjectCommand(journal, addCommand), 1);
    assert.equal(journal.currentHash, addCommand.resultHash);
    destroyProjectAssetImportEdit(add);
    assert.equal(add.closed, true);
    assert.deepEqual(addCommand.writeIds, [assetId]);
    assert.throws(() => applyProjectAssetImportEdit(add, "forward"), /closed/u);
    const secondHash = "4".repeat(64), secondBlob = Object.freeze({ sha256: secondHash,
        byteLength: 456, mime: "model/gltf-binary" });
    const replace = await createProjectAssetImportEdit(added,
    record(secondHash, "5".repeat(64)), secondBlob, assetId, "01890f42-7b2c-7cc8-98c4-dc0c0c07398f", digest);
    const replaced = applyProjectAssetImportEdit(replace, "forward");
    assert.equal(replaced.revision, 2);
    assert.equal(replaced.assets.length, base.assets.length + 1);
    assert.deepEqual(replaced.blobs, [secondBlob]);
    const replaceCommand = readProjectAssetImportCommand(replace);
    assert.deepEqual(replaceCommand.readIds, [assetId]);
    assert.deepEqual(replaceCommand.writeIds, [assetId]);
    assert.deepEqual(encodeProjectFile(applyProjectAssetImportEdit(replace, "inverse")), encodeProjectFile(added));
    destroyProjectAssetImportEdit(replace);
});
test("AX-PRJ-039–042 reject mismatches, identity drift, accessors and foreign lifecycle", async () => {
    const base = createNewProjectEnvelope(projectId, sceneId, "Hostile Asset");
    const blob = Object.freeze({ sha256: "1".repeat(64), byteLength: 1, mime: "model/gltf-binary" });
    await assert.rejects(() => createProjectAssetImportEdit(base, record("2".repeat(64), "3".repeat(64)), blob, assetId, commandId, digest), /input/u);
    await assert.rejects(() => createProjectAssetImportEdit(base, record(blob.sha256, "3".repeat(64)), blob, sceneId, commandId, digest), /ambiguous/u);
    const accessor = Object.freeze(Object.defineProperties({}, {
        assetId: { enumerable: true, get: () => sourceKey }, displayName: { enumerable: true, value: "Room" },
        kind: { enumerable: true, value: "model" }, sourceHash: { enumerable: true, value: blob.sha256 },
        recipeHash: { enumerable: true, value: "2".repeat(64) }, artifactKey: { enumerable: true, value: "3".repeat(64) },
        dependencyIds: { enumerable: true, value: Object.freeze([]) },
    }));
    await assert.rejects(() => createProjectAssetImportEdit(base, accessor as never, blob, assetId, commandId, digest), /accessor/u);
    assert.throws(() => applyProjectAssetImportEdit(Object.freeze({ kind: "foreign" }) as never, "forward"), /foreign/u);
    assert.throws(() => readProjectAssetImportCommand(Object.freeze({ kind: "foreign" }) as never), /foreign/u);
    assert.throws(() => destroyProjectAssetImportEdit(Object.freeze({ kind: "foreign" }) as never), /foreign/u);
});
