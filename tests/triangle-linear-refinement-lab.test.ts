import assert from "node:assert/strict";
import test from "node:test";
import { runTriangleLinearExperiment } from "../experiments/triangle-linear-refinement-lab.ts";
test("M23 linear exact-refinement control preserves triangle identity and bounded timings", () => {
    const result = runTriangleLinearExperiment(101, 101, 5);
    assert.equal(result.triangleCount, 20000);
    assert.equal(result.hitCount, 1);
    assert.equal(result.samplesMs.length, 5);
    assert.ok(result.samplesMs.every(value => Number.isFinite(value) && value >= 0));
    assert.ok(result.checksum > 0);
    assert.ok(Object.isFrozen(result));
    assert.ok(Object.isFrozen(result.samplesMs));
});
test("M23 linear exact-refinement control validates its bounded corpus", () => {
    assert.throws(() => runTriangleLinearExperiment(1, 10, 5), RangeError);
    assert.throws(() => runTriangleLinearExperiment(10, 513, 5), RangeError);
    assert.throws(() => runTriangleLinearExperiment(10, 10, 0), RangeError);
});
