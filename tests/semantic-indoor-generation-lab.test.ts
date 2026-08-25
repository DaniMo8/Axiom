import assert from "node:assert/strict";
import test from "node:test";
import { measureSemanticIndoorGeneration } from "../experiments/semantic-indoor-generation-lab.ts";
test("M28 semantic layout publishes only deterministic connected rooms", () => {
    const result = measureSemanticIndoorGeneration(2000, 128);
    assert.equal(result.publishedCount, 2000);
    assert.equal(result.verifiedSolvability, 1);
    assert.equal(result.deterministicReplay, true);
    assert.equal(result.impossibleRejected, true);
    assert.equal(result.multiFloorExact, true);
    assert.equal(result.gateOrderingExact, true);
    assert.equal(result.overrideConflictExplicit, true);
    assert.equal(result.solverNodePeak, 128);
    assert.ok(result.p95Milliseconds < 100);
});
test("M28 semantic layout handles minimum and rejects invalid limits", () => {
    assert.equal(measureSemanticIndoorGeneration(1, 2).verifiedSolvability, 1);
    assert.throws(() => measureSemanticIndoorGeneration(0, 2), RangeError);
    assert.throws(() => measureSemanticIndoorGeneration(100001, 2), RangeError);
    assert.throws(() => measureSemanticIndoorGeneration(1, 1), RangeError);
    assert.throws(() => measureSemanticIndoorGeneration(1, 129), RangeError);
});
