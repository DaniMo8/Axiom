import { createAssetImportManager, destroyAssetImportManager, importAssetSource, prepareAssetImportBatch,
commitPreparedAssetImportBatch, type AssetBatchImportEntry, type AssetImportRequest } from "../src/assets/asset-import-manager.ts";
import type { AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
const digest: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const id = (value: number): string => value.toString(16).padStart(32, "0");
const recipeHash = "1".repeat(64);
function request(index: number): AssetImportRequest {
    return Object.freeze({ assetId: id(index + 1), displayName: `Corpus ${index + 1}`, kind: "model" as const,
        recipeHash, dependencyIds: Object.freeze(index === 0 ? [] : [id(index)]) });
}
function entry(index: number): AssetBatchImportEntry {
    return Object.freeze({ request: request(index), sourceBytes: new Uint8Array([index + 1]) });
}
export async function measureAssetImportBatch(count = 128): Promise<Readonly<Record<string, number>>> {
    if (!Number.isInteger(count) || count < 1 || count > 255)
        throw new RangeError("batch benchmark count is invalid");
    const entries = Object.freeze(Array.from({ length: count }, (_, index) => entry(index)));
    const batch = createAssetImportManager(256, 256, 257, 4096), sequential = createAssetImportManager(256, 256, 257, 4096);
    try {
        const batchStart = performance.now(), prepared = await prepareAssetImportBatch(batch, 0, entries, digest, async () => undefined);
        commitPreparedAssetImportBatch(prepared);
        const batchMs = performance.now() - batchStart, sequentialStart = performance.now();
        let generation = 0;
        for (const value of entries)
            generation = (await importAssetSource(sequential, generation, value.request, value.sourceBytes, digest, async () => undefined)).generation;
        const sequentialMs = performance.now() - sequentialStart;
        if (batchMs > 1500 || batch.generation !== 1 || generation !== count)
            throw new Error("asset import batch performance or generation budget failed");
        return Object.freeze({ count, batchMs, sequentialMs, batchGenerations: batch.generation,
            sequentialGenerations: generation });
    }
    finally {
        destroyAssetImportManager(batch);
        destroyAssetImportManager(sequential);
    }
}
