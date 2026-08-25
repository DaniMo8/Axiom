import assert from "node:assert/strict";
import test from "node:test";
import { measureSparseTerrain } from "../experiments/terrain-sparse-residual-lab.ts";
test("M29 sparse terrain preserves edits and reports the declared byte model", () => {
    const result = measureSparseTerrain(262144, 100000);
    assert.equal(result.regenerationExact, true);
    assert.ok(result.savedFraction >= .8);
    assert.ok(Number.isFinite(result.slowdown));
});
test("M29 sparse terrain validates representative and query limits", () => {
    assert.throws(() => measureSparseTerrain(65535, 1), RangeError);
    assert.throws(() => measureSparseTerrain(65537, 1), RangeError);
    assert.throws(() => measureSparseTerrain(16778240, 1), RangeError);
    assert.throws(() => measureSparseTerrain(65536, 0), RangeError);
    assert.throws(() => measureSparseTerrain(65536, 2000001), RangeError);
});
