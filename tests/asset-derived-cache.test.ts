import assert from "node:assert/strict";
import test from "node:test";
import { compileAssetVariantRecipe, copyAssetDerivedCacheEntry, copyAssetDerivedCacheReceipts, createAssetDerivedCache,
decodeAssetDerivedCache, destroyAssetDerivedCache, encodeAssetDerivedCache, putAssetDerivedCache } from "../src/assets/asset-derived-cache.ts";
test("AX-ADB-081..089 own deterministic variant cache and canonical persistence", () => {
    const cache = createAssetDerivedCache(64), recipe = compileAssetVariantRecipe("safe", "rle");
    const receipt = putAssetDerivedCache(cache, "a".repeat(64), recipe, new Uint8Array([7, 7, 7, 8]));
    assert.deepEqual(Array.from(copyAssetDerivedCacheEntry(cache, receipt.key)!), [3, 7, 1, 8]);
    assert.equal(copyAssetDerivedCacheReceipts(cache)[0]!.artifactBytes, 4);
    const bytes = encodeAssetDerivedCache(cache), copy = decodeAssetDerivedCache(bytes, 64);
    assert.deepEqual(encodeAssetDerivedCache(copy), bytes);
    const before = cache.byteLength;
    const large = new Uint8Array(64);
    large.forEach((_, index) => { large[index] = index % 2; });
    assert.throws(() => putAssetDerivedCache(cache, "b".repeat(64), recipe, large));
    assert.equal(cache.byteLength, before);
    destroyAssetDerivedCache(copy);
    destroyAssetDerivedCache(cache);
});
