import assert from "node:assert/strict";
import test from "node:test";
import { createAssetImportManager, deleteImportedAsset, destroyAssetImportManager, importAssetSource,
inspectAssetReimportConflict, repairImportedAssetDependency, previewImportedAssetDeletion } from "../src/assets/asset-import-manager.ts";
const id = (n: number) => n.toString(16).padStart(32,
"0"), recipe = "a".repeat(64), sha = async (bytes: Uint8Array) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
const request = (assetId: string, dependencyIds: readonly string[]) => Object.freeze({ assetId, displayName: assetId,
    kind: "model" as const, recipeHash: recipe, dependencyIds });
test("AX-ADB-051/052 preview dependency blocking and optimistic reimport conflicts", async () => {
    const manager = createAssetImportManager(8, 8, 9, 1024), validate = async () => { };
    const first = await importAssetSource(manager, 0, request(id(1), Object.freeze([])), new Uint8Array([1]), sha, validate);
    await importAssetSource(manager, 1, request(id(2), Object.freeze([id(1)])), new Uint8Array([2]), sha, validate);
    assert.deepEqual(previewImportedAssetDeletion(manager, id(1)).dependentAssetIds, [id(2)]);
    assert.equal(previewImportedAssetDeletion(manager, id(1)).blocked, true);
    assert.equal(inspectAssetReimportConflict(manager, id(1), 1, first.sourceHash).conflict, true);
    assert.equal(inspectAssetReimportConflict(manager, id(1), 2, first.sourceHash).conflict, false);
    await importAssetSource(manager, 2, request(id(3), Object.freeze([])), new Uint8Array([3]), sha, validate);
    const repaired = await repairImportedAssetDependency(manager, 3, id(2), id(1), id(3), sha);
    assert.equal(repaired.generation, 4);
    assert.equal(repaired.replaced, true);
    const leaf = previewImportedAssetDeletion(manager, id(2));
    assert.equal(leaf.blocked, false);
    assert.equal(deleteImportedAsset(manager, leaf), 5);
    assert.throws(() => deleteImportedAsset(manager, leaf), RangeError);
    destroyAssetImportManager(manager);
});
