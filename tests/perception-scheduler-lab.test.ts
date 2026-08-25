import assert from "node:assert/strict";
import test from "node:test";
import { measurePerceptionScheduler } from "../experiments/perception-scheduler-lab.ts";
test("M26 perception scheduler cuts rays while preserving all critical service", () => {
    const result = measurePerceptionScheduler();
    assert.equal(result.reductionFraction, 0.6);
    assert.equal(result.criticalMisses, 0);
    assert.ok(result.maximumServiceGap <= 3);
});
test("M26 perception selection is deterministic and has exact full-budget fallback", () => {
    const first = measurePerceptionScheduler(1000, 400, 10, 25);
    const second = measurePerceptionScheduler(1000, 400, 10, 25);
    assert.equal(first.selectionChecksum, second.selectionChecksum);
    const full = measurePerceptionScheduler(1000, 1000, 2, 25);
    assert.equal(full.reductionFraction, 0);
    assert.equal(full.maximumServiceGap, 1);
});
test("M26 perception lab rejects malformed and excessive limits", () => {
    assert.throws(() => measurePerceptionScheduler(10, 11), RangeError);
    assert.throws(() => measurePerceptionScheduler(10, 5, 1, 6), RangeError);
    assert.throws(() => measurePerceptionScheduler(10, 5, 0), RangeError);
});
