import assert from "node:assert/strict";
import test from "node:test";
import { createAssetImportManager, destroyAssetImportManager, findDuplicateAssetSources, importAssetSource } from "../src/assets/asset-import-manager.ts";
const digest = async (bytes: Uint8Array) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes.slice().buffer));
test("AX-ADB-059 finds stable source duplicates without mutating the catalog", async () => {
    const manager = createAssetImportManager(4, 4, 5, 1024), bytes = new Uint8Array([1, 2, 3]);
    const request = Object.freeze({ assetId: "1".repeat(32), displayName: "One", kind: "model" as const,
        recipeHash: "2".repeat(64), dependencyIds: Object.freeze([]) });
    await importAssetSource(manager, 0, request, bytes, digest, async () => undefined);
    const before = manager.generation, duplicates = await findDuplicateAssetSources(manager, bytes, digest);
    assert.deepEqual(duplicates, [request.assetId]);
    assert.equal(manager.generation, before);
    assert.deepEqual(await findDuplicateAssetSources(manager, new Uint8Array([9]), digest), []);
    destroyAssetImportManager(manager);
});
