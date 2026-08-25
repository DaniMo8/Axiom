import assert from "node:assert/strict";
import test from "node:test";
import { adoptAssetResident, createAssetResidencyManager, destroyAssetResidencyManager, readAssetResidencySnapshot, releaseAssetResident,
setAssetResidentProtection, sweepAssetResidency, touchAssetResident, type AssetResidencyStage } from "../src/assets/asset-residency.ts";
const id = (value: number): string => value.toString(16).padStart(32, "0");
const record = (asset: number, stage: AssetResidencyStage, bytes: number, pinned = false, referenceCount = 0) => Object.freeze({
    assetId: id(asset), stage, bytes, rebuildMicroseconds: asset * 100, pinned, referenceCount,
});
test("ADB-021/022 own exact bounded residency ledgers", () => {
    assert.throws(() => createAssetResidencyManager(0, 1, 2, 1), RangeError);
    assert.throws(() => createAssetResidencyManager(1, 2, 2, 1), RangeError);
    const manager = createAssetResidencyManager(3, 100, 150, 2), released: number[] = [];
    adoptAssetResident(manager, record(1, "source", 60), () => released.push(1));
    adoptAssetResident(manager, record(1, "cpu", 60), () => released.push(2));
    adoptAssetResident(manager, record(1, "gpu", 60), () => released.push(3));
    assert.deepEqual([manager.entryCount, manager.retainedBytes, manager.generation], [3, 180, 3]);
    assert.throws(() => adoptAssetResident(manager, record(1, "gpu", 1), () => undefined), RangeError);
    assert.deepEqual(released, []);
});
test("ADB-025 evicts GPU then CPU to the low watermark", () => {
    const manager = createAssetResidencyManager(4, 100, 150, 4), released: string[] = [];
    adoptAssetResident(manager, record(1, "source", 60), () => released.push("source"));
    adoptAssetResident(manager, record(2, "cpu", 60), () => released.push("cpu"));
    adoptAssetResident(manager, record(3, "gpu", 60), () => released.push("gpu"));
    const report = sweepAssetResidency(manager);
    assert.deepEqual(report, { releasedCount: 2, releasedBytes: 120, releaseFailures: 0, budgetSatisfied: true });
    assert.deepEqual(released, ["gpu", "cpu"]);
    assert.equal(manager.retainedBytes, 60);
});
test("ADB-023/024 use LRU and protect pinned or referenced owners", () => {
    const manager = createAssetResidencyManager(4, 50, 100, 4), released: number[] = [];
    adoptAssetResident(manager, record(1, "gpu", 40, true), () => released.push(1));
    adoptAssetResident(manager, record(2, "gpu", 40, false, 1), () => released.push(2));
    adoptAssetResident(manager, record(3, "gpu", 40), () => released.push(3));
    touchAssetResident(manager, id(3), "gpu");
    const blocked = sweepAssetResidency(manager);
    assert.deepEqual([blocked.releasedCount, blocked.budgetSatisfied], [1, false]);
    assert.deepEqual(released, [3]);
    setAssetResidentProtection(manager, id(1), "gpu", false, 0);
    const completed = sweepAssetResidency(manager);
    assert.deepEqual([completed.releasedCount, completed.budgetSatisfied], [1, true]);
    assert.equal(manager.retainedBytes, 40);
    assert.deepEqual(released, [3, 1]);
});
test("ADB-023 deterministically evicts the oldest owner within one stage", () => {
    const manager = createAssetResidencyManager(4, 50, 100, 4), released: number[] = [];
    adoptAssetResident(manager, record(1, "cpu", 40), () => released.push(1));
    adoptAssetResident(manager, record(2, "cpu", 40), () => released.push(2));
    touchAssetResident(manager, id(1), "cpu");
    adoptAssetResident(manager, record(3, "cpu", 40), () => released.push(3));
    sweepAssetResidency(manager);
    assert.deepEqual(released, [2, 1]);
});
test("ADB-025 bounds releases per sweep and contains callback failures/reentrancy", () => {
    const manager = createAssetResidencyManager(4, 10, 50, 1);
    let reentrantRejected = false;
    adoptAssetResident(manager, record(1, "gpu", 30), () => {
        try {
            touchAssetResident(manager, id(2), "gpu");
        }
        catch (error) {
            reentrantRejected = error instanceof TypeError;
        }
        throw new Error("release failed");
    });
    adoptAssetResident(manager, record(2, "gpu", 30), () => undefined);
    const first = sweepAssetResidency(manager);
    assert.deepEqual(first, { releasedCount: 1, releasedBytes: 30, releaseFailures: 1, budgetSatisfied: false });
    assert.equal(reentrantRejected, true);
    assert.equal(manager.releaseFailureCount, 1);
    const second = sweepAssetResidency(manager);
    assert.deepEqual([second.releasedCount, second.budgetSatisfied, manager.entryCount], [1, true, 0]);
});
test("ADB-026 returns deeply frozen ordered independent snapshots", () => {
    const manager = createAssetResidencyManager(4, 100, 200, 2);
    adoptAssetResident(manager, record(2, "source", 20), () => undefined);
    adoptAssetResident(manager, record(1, "gpu", 20), () => undefined);
    const snapshot = readAssetResidencySnapshot(manager);
    assert.equal(Object.isFrozen(snapshot), true);
    assert.equal(Object.isFrozen(snapshot.records), true);
    assert.deepEqual(snapshot.records.map(item => `${item.stage}:${item.assetId}`), [`gpu:${id(1)}`, `source:${id(2)}`]);
    setAssetResidentProtection(manager, id(1), "gpu", true, 2);
    assert.deepEqual([snapshot.records[0]!.pinned, snapshot.records[0]!.referenceCount], [false, 0]);
});
test("ADB-031 explicitly releases a keyed owner without recording eviction", () => {
    const manager = createAssetResidencyManager(2, 10, 20, 1);
    let released = 0, reentrant = false;
    adoptAssetResident(manager, record(1, "cpu", 8), () => {
        released += 1;
        try {
            touchAssetResident(manager, id(1), "cpu");
        }
        catch (error) {
            reentrant = error instanceof TypeError;
        }
    });
    assert.deepEqual(releaseAssetResident(manager, id(1), "cpu"), { releasedBytes: 8, releaseFailed: false });
    assert.deepEqual([released, reentrant, manager.entryCount, manager.retainedBytes, manager.evictionCount], [1, true, 0, 0, 0]);
    assert.throws(() => releaseAssetResident(manager, id(1), "cpu"), RangeError);
});
test("ADB-027 releases all remaining owners once in deterministic order", () => {
    const manager = createAssetResidencyManager(4, 100, 200, 2), released: string[] = [];
    adoptAssetResident(manager, record(2, "source", 20), () => released.push("source"));
    adoptAssetResident(manager, record(1, "gpu", 20), () => released.push("gpu"));
    destroyAssetResidencyManager(manager);
    destroyAssetResidencyManager(manager);
    assert.deepEqual(released, ["gpu", "source"]);
    assert.equal(manager.closed, true);
    assert.deepEqual([manager.entryCount, manager.retainedBytes, manager.generation], [0, 0, 0]);
    assert.throws(() => destroyAssetResidencyManager(Object.freeze({}) as typeof manager), TypeError);
});
