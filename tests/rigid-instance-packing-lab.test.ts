import assert from "node:assert/strict";
import test from "node:test";
import { runRigidInstancePackingExperiment } from "../experiments/rigid-instance-packing-lab.ts";
test("M23 3x4 rigid instance packing is exact but fails its CPU gate", () => {
    const result = runRigidInstancePackingExperiment(100000, 5);
    assert.equal(result.instanceCount, 100000);
    assert.equal(result.fullBytes, 6400000);
    assert.equal(result.packedBytes, 4800000);
    assert.ok(Number.isFinite(result.checksum));
    assert.equal(result.adopted, false);
    assert.ok(Object.isFrozen(result));
});
test("M23 rigid instance packing experiment validates its corpus", () => {
    assert.throws(() => runRigidInstancePackingExperiment(0, 5), RangeError);
    assert.throws(() => runRigidInstancePackingExperiment(100001, 5), RangeError);
    assert.throws(() => runRigidInstancePackingExperiment(10, 4), RangeError);
});
