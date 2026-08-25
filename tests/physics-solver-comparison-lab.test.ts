import assert from "node:assert/strict";
import test from "node:test";
import { comparePhysicsSolvers } from "../experiments/physics-solver-comparison-lab.ts";
test("M27 solver comparison reports finite deterministic rigid-chain evidence", () => {
    const first = comparePhysicsSolvers(32, 120);
    const second = comparePhysicsSolvers(32, 120);
    for (const solver of [first.sequentialImpulses, first.xpbd]) {
        assert.ok(Number.isFinite(solver.maximumPenetration));
        assert.ok(Number.isFinite(solver.maximumJointDrift));
        assert.ok(Number.isFinite(solver.finalKineticEnergy));
        assert.ok(solver.persistentBytes > 0);
    }
    assert.equal(first.sequentialImpulses.stateHash, second.sequentialImpulses.stateHash);
    assert.equal(first.xpbd.stateHash, second.xpbd.stateHash);
});
test("M27 solver comparison covers minimum and rejects malformed limits", () => {
    assert.equal(comparePhysicsSolvers(2, 1).bodyCount, 2);
    assert.throws(() => comparePhysicsSolvers(1, 1), RangeError);
    assert.throws(() => comparePhysicsSolvers(2049, 1), RangeError);
    assert.throws(() => comparePhysicsSolvers(2, 0), RangeError);
    assert.throws(() => comparePhysicsSolvers(2, 36001), RangeError);
});
