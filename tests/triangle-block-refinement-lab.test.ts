import assert from "node:assert/strict";
import test from "node:test";
import { runTriangleBlockExperiment } from "../experiments/triangle-block-refinement-lab.ts";
test("M23 triangle-block control exposes coherent gain and shuffled collapse", () => {
    const result = runTriangleBlockExperiment(101, 101, 32);
    assert.equal(result.triangleCount, 20000);
    assert.equal(result.blockCount, 625);
    assert.equal(result.byteLength, 15000);
    assert.ok(result.coherentVisited < result.triangleCount * .01);
    assert.ok(result.shuffledVisited > result.triangleCount * .6);
    assert.equal(result.adopted, false);
    assert.ok(Object.isFrozen(result));
});
test("M23 triangle-block control validates its bounded corpus", () => {
    assert.throws(() => runTriangleBlockExperiment(1, 10, 32), RangeError);
    assert.throws(() => runTriangleBlockExperiment(10, 513, 32), RangeError);
    assert.throws(() => runTriangleBlockExperiment(10, 10, 3), RangeError);
});
