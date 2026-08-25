import assert from "node:assert/strict";
import test from "node:test";
import { measureAvoidanceLattice } from "../experiments/avoidance-lattice-lab.ts";
test("M26 fixed avoidance lattice is reorder-invariant and avoids the opposing corpus", () => {
    const result = measureAvoidanceLattice();
    assert.equal(result.forwardHash, result.reverseHash);
    assert.equal(result.latticeCollisions, 0);
    assert.equal(result.controlCollisions, 0);
});
test("M26 avoidance lattice is deterministic across repeated runs", () => {
    const first = measureAvoidanceLattice(100, 16, 64);
    const second = measureAvoidanceLattice(100, 16, 64);
    assert.equal(first.forwardHash, second.forwardHash);
    assert.equal(first.latticeCollisions, second.latticeCollisions);
});
test("M26 avoidance lab rejects odd, malformed, and excessive limits", () => {
    assert.throws(() => measureAvoidanceLattice(3), RangeError);
    assert.throws(() => measureAvoidanceLattice(100, 2), RangeError);
    assert.throws(() => measureAvoidanceLattice(100, 32, 16), RangeError);
});
