import assert from "node:assert/strict";
import test from "node:test";
import { abortPreparedAssetImportBatch, commitPreparedAssetImportBatch, copyImportedAssetSource, createAssetImportManager,
destroyAssetImportManager, importAssetSource, importAssetSourceBatch, prepareAssetImportBatch, readAssetImportSnapshot, readPreparedAssetImportBatch,
type AssetBatchImportEntry, type AssetImportRequest, type AssetImportValidator } from "../src/assets/asset-import-manager.ts";
import type { AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
const digest: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const assetId = (value: number): string => value.toString(16).padStart(32, "0");
const recipeHash = "1".repeat(64);
const request = (value: number, dependencies: readonly string[] = Object.freeze([])): AssetImportRequest => Object.freeze({
    assetId: assetId(value), displayName: `Package ${value}`, kind: "model" as const, recipeHash,
    dependencyIds: Object.freeze([...dependencies]),
});
const entry = (value: number, dependencies: readonly string[] = Object.freeze([])): AssetBatchImportEntry => Object.freeze({
    request: request(value, dependencies), sourceBytes: new Uint8Array([value]),
});
const valid: AssetImportValidator = async () => undefined;
test("ADB-090/091/092/093 publishes a dependency-first batch in one generation", async () => {
    const manager = createAssetImportManager(8, 8, 9, 1024);
    const entries = Object.freeze([entry(1), entry(2, Object.freeze([assetId(1)])),
        entry(3, Object.freeze([assetId(1), assetId(2)]))]);
    const prepared = await prepareAssetImportBatch(manager, 0, entries, digest, valid), preview = readPreparedAssetImportBatch(prepared);
    assert.deepEqual([preview.baseGeneration, preview.records.length, preview.sourceBytes, manager.generation], [0, 3, 3, 0]);
    assert.ok(Object.isFrozen(preview.records));
    const receipt = commitPreparedAssetImportBatch(prepared);
    assert.deepEqual([receipt.generation, ...receipt.results.map(result => result.generation)], [1, 1, 1, 1]);
    assert.deepEqual(readAssetImportSnapshot(manager).records.map(record => record.assetId), [assetId(1), assetId(2), assetId(3)]);
    assert.deepEqual(Array.from(copyImportedAssetSource(manager, assetId(2))), [2]);
    assert.throws(() => commitPreparedAssetImportBatch(prepared), /closed or foreign/u);
    destroyAssetImportManager(manager);
});
test("ADB-091 validation failure releases every staged source and preserves exact prior state", async () => {
    const manager = createAssetImportManager(8, 8, 9, 1024);
    await importAssetSource(manager, 0, request(8), new Uint8Array([8, 9]), digest, valid);
    const before = readAssetImportSnapshot(manager), source = copyImportedAssetSource(manager, assetId(8));
    let validations = 0;
    await assert.rejects(() => prepareAssetImportBatch(manager, 1, Object.freeze([entry(1), entry(2)]), digest, async () => {
        validations += 1;
        if (validations === 2)
            throw new Error("package validator failed");
    }), /validator failed/u);
    assert.deepEqual(readAssetImportSnapshot(manager), before);
    assert.deepEqual(Array.from(copyImportedAssetSource(manager, assetId(8))), Array.from(source));
    assert.deepEqual([manager.generation, manager.assetCount, manager.sourceCount, manager.leaseCount, manager.retainedBytes], [1, 1, 1, 1, 2]);
    destroyAssetImportManager(manager);
});
test("ADB-091 rejects out-of-order, duplicate, replacement, and capacity batches without mutation", async () => {
    const manager = createAssetImportManager(3, 3, 4, 4);
    await importAssetSource(manager, 0, request(9), new Uint8Array([9]), digest, valid);
    const before = readAssetImportSnapshot(manager);
    await assert.rejects(() =>
    prepareAssetImportBatch(manager, 1, Object.freeze([entry(2, Object.freeze([assetId(1)])), entry(1)]), digest, valid), /dependency-first/u);
    await assert.rejects(() => prepareAssetImportBatch(manager, 1, Object.freeze([entry(1), entry(1)]), digest, valid), /duplicated/u);
    await assert.rejects(() => prepareAssetImportBatch(manager, 1, Object.freeze([entry(9)]), digest, valid), /must be new/u);
    await assert.rejects(() => prepareAssetImportBatch(manager,
    1, Object.freeze([{ ...entry(9), request: request(9) } as AssetBatchImportEntry]), digest, valid), /frozen plain/u);
    let accessed = false;
    const hostile = Object.freeze(Object.defineProperties({}, {
        request: { enumerable: true, get: () => { accessed = true; return request(1); } },
        sourceBytes: { enumerable: true, value: new Uint8Array([1]) },
    })) as AssetBatchImportEntry;
    await assert.rejects(() => prepareAssetImportBatch(manager, 1, Object.freeze([hostile]), digest, valid), /data properties/u);
    assert.equal(accessed, false);
    await assert.rejects(() => prepareAssetImportBatch(manager, 1, Object.freeze([entry(1), entry(2), entry(3)]), digest, valid), /capacity/u);
    assert.deepEqual(readAssetImportSnapshot(manager), before);
    assert.deepEqual([manager.sourceCount, manager.leaseCount, manager.retainedBytes], [1, 1, 1]);
    destroyAssetImportManager(manager);
});
test("ADB-094/095 abort is idempotent and input bytes are independently owned", async () => {
    const manager = createAssetImportManager(4, 4, 5, 64), bytes = new Uint8Array([4, 5]);
    const prepared = await prepareAssetImportBatch(manager, 0, Object.freeze([Object.freeze({ request: request(4), sourceBytes: bytes })]), digest, valid);
    bytes.fill(99);
    assert.equal(readPreparedAssetImportBatch(prepared).sourceBytes, 2);
    abortPreparedAssetImportBatch(prepared);
    abortPreparedAssetImportBatch(prepared);
    assert.deepEqual([manager.generation, manager.sourceCount, manager.leaseCount, manager.retainedBytes], [0, 0, 0, 0]);
    const result = await importAssetSourceBatch(manager, 0, Object.freeze([entry(5), entry(6, Object.freeze([assetId(5)]))]), digest, valid);
    assert.deepEqual([result.generation, manager.generation, manager.assetCount], [1, 1, 2]);
    destroyAssetImportManager(manager);
});
test("ADB-091 close during an awaited batch validator tears down every owner", async () => {
    const manager = createAssetImportManager(4, 4, 5, 64);
    let resume: (() => void) | undefined;
    const pending = prepareAssetImportBatch(manager, 0, Object.freeze([entry(1), entry(2)]), digest, async (_bytes, record) => {
        if (record.assetId === assetId(2))
            await new Promise<void>(resolve => { resume = resolve; });
    });
    for (let turn = 0; turn < 20 && resume === undefined; turn += 1)
        await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.notEqual(resume, undefined);
    destroyAssetImportManager(manager);
    resume?.();
    await assert.rejects(pending, /closed|stale/u);
    assert.deepEqual([manager.closed, manager.generation, manager.assetCount, manager.sourceCount,
        manager.leaseCount, manager.retainedBytes], [true, 0, 0, 0, 0, 0]);
});
