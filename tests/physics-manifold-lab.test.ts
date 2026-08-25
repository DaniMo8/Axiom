import assert from "node:assert/strict";
import test from "node:test";
import { buildPersistentManifold, measurePersistentManifold } from "../experiments/physics-manifold-lab.ts";
test("M27 manifold reduction and warm-start ownership are deterministic", () => {
    const result = measurePersistentManifold();
    assert.equal(result.retainedCount, 4);
    assert.equal(result.reorderExact, true);
    assert.equal(result.deepestRetained, true);
    assert.equal(result.warmStartMatches, 4);
    assert.equal(result.materialInvalidated, true);
    assert.equal(result.shapeInvalidated, true);
    assert.equal(result.teleportCleared, true);
    assert.equal(result.bytes, 4 * (4 + 3 * 8 + 8 + 8 + 2 * 8));
});
test("M27 manifold validation rejects duplicate features and bad generations", () => {
    const candidate = { feature: 1, x: 0, y: 0, z: 0, separation: -1 };
    assert.throws(() => buildPersistentManifold([candidate, candidate], null, 1, 1), /duplicate/);
    assert.throws(() => buildPersistentManifold([], null, 0, 1), RangeError);
    assert.throws(() => buildPersistentManifold([{ ...candidate, separation: Number.NaN }], null, 1, 1), RangeError);
});
