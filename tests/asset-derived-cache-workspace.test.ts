import assert from "node:assert/strict";
import test from "node:test";
import { compileAssetVariantRecipe,
createAssetDerivedCache, destroyAssetDerivedCache, encodeAssetDerivedCache, putAssetDerivedCache } from "../src/assets/asset-derived-cache.ts";
import { createProjectIdGenerator } from "../src/project/project-identity.ts";
import { closeProjectWorkspace,
commitWorkspaceAssetDerivedCache, copyWorkspaceAssetDerivedCache, createProjectWorkspace } from "../src/project/project-workspace.ts";
const digest = async (bytes: Uint8Array) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
test("AX-PRJ-107/108 journal and copy exact canonical AXDDC1", async () => {
    const workspace
    = await createProjectWorkspace(null, null, "aa".repeat(16), 1000, 5000, digest, createProjectIdGenerator(), bytes => bytes.fill(4), "Cache");
    const cache = createAssetDerivedCache(64);
    putAssetDerivedCache(cache, "b".repeat(64), compileAssetVariantRecipe("balanced", "rle"), new Uint8Array([1, 1, 1, 2]));
    const bytes = encodeAssetDerivedCache(cache);
    await commitWorkspaceAssetDerivedCache(workspace, bytes, "01890f81-7b2c-7cc8-98c4-dc0c0c07398f", "01890f82-7b2c-7cc8-98c4-dc0c0c07398f");
    assert.deepEqual(copyWorkspaceAssetDerivedCache(workspace)?.bytes, bytes);
    destroyAssetDerivedCache(cache);
    closeProjectWorkspace(workspace);
});
