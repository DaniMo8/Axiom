import assert from "node:assert/strict";
import test from "node:test";
import { runTriangleBvhExperiment } from "../experiments/triangle-bvh-refinement-lab.ts";
test("M23 median-BVH control is exact and order-invariant on 20000 triangles", () => {
    const result = runTriangleBvhExperiment(101, 101, 8);
    assert.equal(result.triangleCount, 20000);
    assert.equal(result.coherentParameter, 10);
    assert.equal(result.shuffledParameter, 10);
    assert.ok(result.coherentVisited <= 16);
    assert.ok(result.shuffledVisited <= 16);
    assert.ok(result.byteLength <= 360000);
    assert.equal(result.adopted, true);
    assert.ok(Object.isFrozen(result));
});
test("M23 median-BVH control validates its bounded corpus", () => {
    assert.throws(() => runTriangleBvhExperiment(1, 10, 8), RangeError);
    assert.throws(() => runTriangleBvhExperiment(10, 513, 8), RangeError);
    assert.throws(() => runTriangleBvhExperiment(10, 10, 1), RangeError);
});
