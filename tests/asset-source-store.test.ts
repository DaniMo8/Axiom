import assert from "node:assert/strict";
import test from "node:test";
import { acquireAssetSource, copyAssetSourceBytes, createAssetSourceStore,
destroyAssetSourceStore, releaseAssetSource, sha256AssetBytes, type AssetSha256Adapter } from "../src/assets/asset-source-store.ts";
const webSha256: AssetSha256Adapter = async (bytes) => crypto.subtle.digest("SHA-256", bytes.slice().buffer as ArrayBuffer);
const zeroDigest: AssetSha256Adapter = async () => new Uint8Array(32);
test("ADB-005 hashes standard SHA-256 vectors without exposing caller storage", async () => {
    const emptyRejected = sha256AssetBytes(new Uint8Array(), webSha256);
    await assert.rejects(emptyRejected, RangeError);
    const bytes = new TextEncoder().encode("abc");
    let received: Uint8Array | undefined;
    const adapter: AssetSha256Adapter = async (copy) => {
        received = copy;
        copy[0] = 0;
        return crypto.subtle.digest("SHA-256", new TextEncoder().encode("abc"));
    };
    assert.equal(await sha256AssetBytes(bytes, adapter), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    assert.notEqual(received, bytes);
    assert.equal(bytes[0], 97);
});
test("ADB-005 rejects hostile digest adapters and malformed views", async () => {
    const bytes = new Uint8Array([1]);
    await assert.rejects(sha256AssetBytes(bytes, async () => new Uint8Array(31)), RangeError);
    const backing = new Uint8Array(34);
    await assert.rejects(sha256AssetBytes(bytes, async () => backing.subarray(1, 33)), RangeError);
    await assert.rejects(sha256AssetBytes(bytes, async () => "bad" as unknown as Uint8Array), TypeError);
    await assert.rejects(sha256AssetBytes(bytes, async () => { throw new Error("adapter failure"); }), /adapter failure/);
});
test("ADB-006 validates limits and exposes coherent immutable counters", () => {
    assert.throws(() => createAssetSourceStore(0, 1), RangeError);
    assert.throws(() => createAssetSourceStore(1, 0), RangeError);
    assert.throws(() => createAssetSourceStore(4097, 1), RangeError);
    const store = createAssetSourceStore(2, 8);
    assert.equal(Object.isFrozen(store), true);
    assert.deepEqual([store.sourceCount, store.retainedBytes, store.leaseCount, store.closed], [0, 0, 0, false]);
});
test("ADB-007 deduplicates sequential and concurrent identical sources", async () => {
    const store = createAssetSourceStore(4, 64);
    const original = new Uint8Array([1, 2, 3, 4]);
    const first = await acquireAssetSource(store, original, webSha256);
    original.fill(9);
    assert.deepEqual(Array.from(copyAssetSourceBytes(first)), [1, 2, 3, 4]);
    const [second, third] = await Promise.all([
        acquireAssetSource(store, new Uint8Array([1, 2, 3, 4]), webSha256),
        acquireAssetSource(store, new Uint8Array([1, 2, 3, 4]), webSha256),
    ]);
    assert.deepEqual([store.sourceCount, store.retainedBytes, store.leaseCount], [1, 4, 3]);
    assert.equal(first.verifiedHash, second.verifiedHash);
    releaseAssetSource(second);
    releaseAssetSource(first);
    releaseAssetSource(third);
    assert.deepEqual([store.sourceCount, store.retainedBytes, store.leaseCount], [0, 0, 0]);
});
test("ADB-007 rejects digest collisions without changing published state", async () => {
    const store = createAssetSourceStore(2, 8);
    const lease = await acquireAssetSource(store, new Uint8Array([1, 2]), zeroDigest);
    await assert.rejects(acquireAssetSource(store, new Uint8Array([1, 3]), zeroDigest), /collision/);
    assert.deepEqual([store.sourceCount, store.retainedBytes, store.leaseCount], [1, 2, 1]);
    releaseAssetSource(lease);
});
test("ADB-007 applies capacity and byte budgets atomically", async () => {
    const capacityStore = createAssetSourceStore(1, 8);
    const first = await acquireAssetSource(capacityStore, new Uint8Array([1]), webSha256);
    await assert.rejects(acquireAssetSource(capacityStore, new Uint8Array([2]), webSha256), RangeError);
    assert.deepEqual([capacityStore.sourceCount, capacityStore.retainedBytes, capacityStore.leaseCount], [1, 1, 1]);
    releaseAssetSource(first);
    const budgetStore = createAssetSourceStore(2, 2);
    await assert.rejects(acquireAssetSource(budgetStore, new Uint8Array([1, 2, 3]), webSha256), RangeError);
    assert.deepEqual([budgetStore.sourceCount, budgetStore.retainedBytes, budgetStore.leaseCount], [0, 0, 0]);
});
test("ADB-007 remains failure-atomic when its store closes during hashing", async () => {
    const store = createAssetSourceStore(2, 8);
    let resume: ((digest: Uint8Array) => void) | undefined;
    const deferred: AssetSha256Adapter = () => new Promise((resolve) => { resume = resolve; });
    const acquisition = acquireAssetSource(store, new Uint8Array([1]), deferred);
    await Promise.resolve();
    destroyAssetSourceStore(store);
    resume?.(new Uint8Array(32));
    await assert.rejects(acquisition, TypeError);
    assert.deepEqual([store.sourceCount, store.retainedBytes, store.leaseCount, store.closed], [0, 0, 0, true]);
});
test("ADB-008/009/010 isolate copies and invalidate leases deterministically", async () => {
    const store = createAssetSourceStore(2, 8);
    const lease = await acquireAssetSource(store, new Uint8Array([4, 5]), webSha256);
    const copy = copyAssetSourceBytes(lease);
    copy[0] = 99;
    assert.deepEqual(Array.from(copyAssetSourceBytes(lease)), [4, 5]);
    releaseAssetSource(lease);
    releaseAssetSource(lease);
    assert.equal(lease.closed, true);
    assert.throws(() => copyAssetSourceBytes(lease), TypeError);
    const next = await acquireAssetSource(store, new Uint8Array([6]), webSha256);
    destroyAssetSourceStore(store);
    destroyAssetSourceStore(store);
    assert.equal(next.closed, true);
    assert.throws(() => copyAssetSourceBytes(next), TypeError);
    assert.throws(() => releaseAssetSource(Object.freeze({}) as typeof lease), TypeError);
    assert.throws(() => destroyAssetSourceStore(Object.freeze({}) as typeof store), TypeError);
});
