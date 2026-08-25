import assert from "node:assert/strict";
import test from "node:test";
import { compareMaterialSolvers } from "../experiments/physics-material-solver-lab.ts";
test("M27 SI and XPBD run the same mixed-mass material corpus deterministically", () => {
    const first = compareMaterialSolvers();
    const second = compareMaterialSolvers();
    for (const solver of [first.sequential, first.xpbd]) {
        assert.ok(Number.isFinite(solver.maximumPenetration));
        assert.ok(Number.isFinite(solver.finalEnergy));
        assert.equal(solver.restingBodies, first.bodyCount);
        assert.ok(solver.persistentBytes > 0);
    }
    assert.equal(first.sequential.stateHash, second.sequential.stateHash);
    assert.equal(first.xpbd.stateHash, second.xpbd.stateHash);
});
test("M27 material solver corpus validates workload limits", () => {
    assert.throws(() => compareMaterialSolvers(0, 1), RangeError);
    assert.throws(() => compareMaterialSolvers(2049, 1), RangeError);
    assert.throws(() => compareMaterialSolvers(1, 0), RangeError);
});
