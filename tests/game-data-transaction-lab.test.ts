import assert from "node:assert/strict";
import test from "node:test";
import { applyModifierCache, buildModifierCache, coalesceCommittedChanges,
measureModifierCache, measureModifierChurn, reduceModifierControl, type LabModifier } from "../experiments/game-data-transaction-lab.ts";
test("M24 modifier cache exactly matches canonical ordered reduction", () => {
    const modifiers: LabModifier[] = [
        { target: 0, operation: "multiply", value: 2, priority: 2, source: 4, sequence: 0 },
        { target: 0, operation: "add", value: 3, priority: 0, source: 3, sequence: 1 },
        { target: 0, operation: "multiply", value: 0.5, priority: 1, source: 2, sequence: 2 }
    ];
    const cache = buildModifierCache(1, modifiers.slice().reverse());
    assert.equal(applyModifierCache(10, 0, cache), reduceModifierControl(10, 0, modifiers));
    assert.equal(cache.byteLength, 16);
    const measured = measureModifierCache(100, 8, 2);
    assert.equal(measured.scanChecksum, measured.cachedChecksum);
    assert.equal(measured.cacheBytes, 100 * 16);
});
test("M24 modifier removal and expiry remain exact and report the P99 gate honestly", () => {
    const result = measureModifierChurn(100, 8);
    assert.equal(result.removalExact, true);
    assert.equal(result.expiryExact, true);
    assert.equal(result.adopted, result.rebuildP99Milliseconds <= result.scanP99Milliseconds);
    assert.throws(() => measureModifierChurn(9), RangeError);
    assert.throws(() => measureModifierChurn(10, 65), RangeError);
});
test("M24 change coalescing publishes first-old/final-new and explicit overflow", () => {
    const changes = Array.from({ length: 100 }, (_, index) => ({ owner: 1, key: 2, oldValue: index, newValue: index + 1 }));
    assert.deepEqual(coalesceCommittedChanges(changes, 1), {
        kind: "changes", records: [{ owner: 1, key: 2, oldValue: 0, newValue: 100 }]
    });
    const overflow = coalesceCommittedChanges([
        { owner: 1, key: 1, oldValue: 0, newValue: 1 },
        { owner: 2, key: 1, oldValue: 0, newValue: 1 }
    ], 1);
    assert.deepEqual(overflow, { kind: "resync", requiredRecords: 2 });
});
test("M24 transaction lab rejects malformed modifiers and discontinuous chains", () => {
    assert.throws(() => buildModifierCache(1, [
        { target: 2, operation: "add", value: 1, priority: 0, source: 0, sequence: 0 }
    ]), RangeError);
    assert.throws(() => applyModifierCache(Number.NaN, 0, new Float64Array(2)), RangeError);
    assert.throws(() => coalesceCommittedChanges([
        { owner: 1, key: 1, oldValue: 0, newValue: 1 },
        { owner: 1, key: 1, oldValue: 2, newValue: 3 }
    ], 1), /noncontiguous/);
});
