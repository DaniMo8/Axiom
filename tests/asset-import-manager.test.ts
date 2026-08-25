import assert from "node:assert/strict";
import test from "node:test";
import { copyImportedAssetSource,
createAssetImportManager, destroyAssetImportManager, importAssetSource, abortPreparedAssetImport, commitPreparedAssetImport, prepareAssetImport,
readAssetImportSnapshot, readPreparedAssetImport, type AssetImportRequest, type AssetImportValidator } from "../src/assets/asset-import-manager.ts";
import type { AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
const sha256: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const id = (value: number): string => value.toString(16).padStart(32, "0");
const recipe = (digit = "1"): string => digit.repeat(64);
const valid: AssetImportValidator = async () => undefined;
function request(assetId: string, dependencies: readonly string[] = Object.freeze([]), recipeHash = recipe()): AssetImportRequest {
    return Object.freeze({ assetId, displayName: `Asset ${assetId.slice(-1)}`, kind: "model" as const, recipeHash,
        dependencyIds: Object.freeze([...dependencies]) });
}
test("ADB-016/017 import and identical reimport preserve exact ledgers", async () => {
    const manager = createAssetImportManager(4, 4, 5, 64);
    const first = await importAssetSource(manager, 0, request(id(1)), new Uint8Array([1, 2, 3]), sha256, valid);
    assert.deepEqual([first.generation, first.replaced, manager.assetCount, manager.sourceCount,
        manager.leaseCount, manager.retainedBytes], [1, false, 1, 1, 1, 3]);
    const second = await importAssetSource(manager, 1, request(id(1)), new Uint8Array([1, 2, 3]), sha256, valid);
    assert.deepEqual([second.generation, second.replaced, manager.assetCount, manager.sourceCount,
        manager.leaseCount, manager.retainedBytes], [2, true, 1, 1, 1, 3]);
    assert.equal(first.sourceHash, second.sourceHash);
});
test("ADB-016 reserves one distinct-source staging slot", () => {
    assert.throws(() => createAssetImportManager(2, 1, 2, 8), RangeError);
    assert.throws(() => createAssetImportManager(4096, 1, 4096, 8), RangeError);
    const manager = createAssetImportManager(2, 1, 3, 8);
    destroyAssetImportManager(manager);
});
test("ADB-017 replacement swaps source only after validator success", async () => {
    const manager = createAssetImportManager(2, 1, 3, 16);
    await importAssetSource(manager, 0, request(id(1)), new Uint8Array([1]), sha256, valid);
    const failing: AssetImportValidator = async (copy) => { copy[0] = 99; throw new Error("decode failed"); };
    await assert.rejects(importAssetSource(manager, 1, request(id(1)), new Uint8Array([2]), sha256, failing), /decode failed/);
    assert.deepEqual(Array.from(copyImportedAssetSource(manager, id(1))), [1]);
    assert.deepEqual([manager.generation, manager.assetCount, manager.sourceCount, manager.leaseCount, manager.retainedBytes], [1, 1, 1, 1, 1]);
});
test("ADB-017 resolves dependency artifact keys and changes them on explicit reimport", async () => {
    const manager = createAssetImportManager(4, 4, 5, 64);
    const parent = await importAssetSource(manager, 0, request(id(1)), new Uint8Array([1]), sha256, valid);
    const child = await importAssetSource(manager, 1, request(id(2), Object.freeze([id(1)])), new Uint8Array([2]), sha256, valid);
    const changed = await importAssetSource(manager, 2, request(id(1), Object.freeze([]), recipe("2")), new Uint8Array([1]), sha256, valid);
    const rebuilt = await importAssetSource(manager, 3, request(id(2), Object.freeze([id(1)])), new Uint8Array([2]), sha256, valid);
    assert.notEqual(parent.artifactKey, changed.artifactKey);
    assert.notEqual(child.artifactKey, rebuilt.artifactKey);
    assert.equal(readAssetImportSnapshot(manager).records[1]!.artifactKey, rebuilt.artifactKey);
});
test("ADB-017 rejects missing dependencies and malformed requests before publication", async () => {
    const manager = createAssetImportManager(2, 1, 3, 8);
    await assert.rejects(importAssetSource(manager, 0, request(id(1), Object.freeze([id(2)])), new Uint8Array([1]), sha256, valid), /missing/);
    await assert.rejects(importAssetSource(manager, 0, { ...request(id(1)) }, new Uint8Array([1]), sha256, valid), TypeError);
    assert.deepEqual([manager.generation, manager.assetCount, manager.sourceCount, manager.leaseCount], [0, 0, 0, 0]);
});
test("ADB-017 reserves exactly one concurrent publisher before duplicate hashing", async () => {
    const manager = createAssetImportManager(3, 1, 4, 16);
    let releaseFirst: (() => void) | undefined;
    const delayed: AssetImportValidator = () => new Promise((resolve) => { releaseFirst = resolve; });
    const first = importAssetSource(manager, 0, request(id(1)), new Uint8Array([1]), sha256, delayed);
    for (let turn = 0; turn < 20 && releaseFirst === undefined; turn += 1)
        await new Promise<void>(resolve => setTimeout(resolve, 0));
    assert.notEqual(releaseFirst, undefined);
    await assert.rejects(() => importAssetSource(manager, 0, request(id(2)), new Uint8Array([2]), sha256, valid), /progress/u);
    releaseFirst?.();
    const firstResult = await first;
    assert.deepEqual([firstResult.generation, manager.assetCount, manager.sourceCount, manager.leaseCount], [1, 1, 1, 1]);
});
test("AX-ADB-047–050 prepare, inspect, abort, commit, and defer manager teardown exactly", async () => {
    const manager = createAssetImportManager(3, 1, 4, 16);
    const aborted = await prepareAssetImport(manager, 0, request(id(1)), new Uint8Array([1]), sha256, valid);
    const snapshot = readPreparedAssetImport(aborted);
    assert.equal(snapshot.baseGeneration, 0);
    assert.equal(snapshot.replaced, false);
    assert.ok(Object.isFrozen(snapshot.record));
    assert.equal(manager.generation, 0);
    abortPreparedAssetImport(aborted);
    abortPreparedAssetImport(aborted);
    assert.deepEqual([manager.generation, manager.sourceCount, manager.leaseCount], [0, 0, 0]);
    const committed = await prepareAssetImport(manager, 0, request(id(1)), new Uint8Array([2]), sha256, valid);
    assert.equal(commitPreparedAssetImport(committed).generation, 1);
    assert.deepEqual(Array.from(copyImportedAssetSource(manager, id(1))), [2]);
    const deferred = await prepareAssetImport(manager, 1, request(id(2)), new Uint8Array([3]), sha256, valid);
    destroyAssetImportManager(manager);
    assert.equal(manager.closed, true);
    assert.equal(commitPreparedAssetImport(deferred).generation, 2);
    assert.equal(manager.closed, true);
    assert.throws(() => readAssetImportSnapshot(manager), /closed/u);
});
test("ADB-017 rejects close during validation and leaves no retained ownership", async () => {
    const manager = createAssetImportManager(2, 1, 3, 8);
    let resume: (() => void) | undefined;
    const delayed: AssetImportValidator = () => new Promise((resolve) => { resume = resolve; });
    const pending = importAssetSource(manager, 0, request(id(1)), new Uint8Array([1]), sha256, delayed);
    for (let turn = 0; turn < 10 && resume === undefined; turn += 1)
        await Promise.resolve();
    destroyAssetImportManager(manager);
    resume?.();
    await assert.rejects(pending, TypeError);
    assert.deepEqual([manager.closed, manager.generation, manager.assetCount, manager.sourceCount, manager.leaseCount], [true, 0, 0, 0, 0]);
});
test("ADB-018/019/020 return isolated data and reject foreign ownership", async () => {
    const manager = createAssetImportManager(2, 1, 3, 8);
    await importAssetSource(manager, 0, request(id(1)), new Uint8Array([7, 8]), sha256, valid);
    const copy = copyImportedAssetSource(manager, id(1));
    copy[0] = 0;
    assert.deepEqual(Array.from(copyImportedAssetSource(manager, id(1))), [7, 8]);
    const snapshot = readAssetImportSnapshot(manager);
    destroyAssetImportManager(manager);
    destroyAssetImportManager(manager);
    assert.equal(snapshot.records.length, 1);
    assert.throws(() => readAssetImportSnapshot(manager), TypeError);
    assert.throws(() => destroyAssetImportManager(Object.freeze({}) as typeof manager), TypeError);
});
