import assert from "node:assert/strict";
import test from "node:test";
import { measureSparseEnvironmentAtlas } from "../experiments/environment-sparse-atlas-lab.ts";
test("M31 sparse atlas preserves fields while applying declared memory gate", () => {
    const result = measureSparseEnvironmentAtlas();
    assert.ok(result.memoryReduction >= .8);
    assert.equal(result.reconstructionExact, true);
    assert.equal(result.seamDifferences, 0);
    assert.ok(Number.isFinite(result.slowdown));
});
test("M31 sparse atlas rejects malformed representative and query bounds", () => {
    assert.throws(() => measureSparseEnvironmentAtlas(65535, 1), RangeError);
    assert.throws(() => measureSparseEnvironmentAtlas(65537, 1), RangeError);
    assert.throws(() => measureSparseEnvironmentAtlas(8388864, 1), RangeError);
    assert.throws(() => measureSparseEnvironmentAtlas(65536, 0), RangeError);
});
