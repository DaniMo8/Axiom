import assert from "node:assert/strict";
import test from "node:test";
import { measureSharedTerrainBorder } from "../experiments/terrain-shared-border-lab.ts";
test("M29 canonical border ownership eliminates height normal and collision seams", () => {
    const result = measureSharedTerrainBorder();
    assert.equal(result.heightSeamDifferences, 0);
    assert.equal(result.normalSeamDifferences, 0);
    assert.equal(result.collisionSeamDifferences, 0);
    assert.equal(result.reorderedExact, true);
    assert.ok(result.memoryOverhead <= .02);
});
test("M29 canonical border handles no edits and rejects invalid limits", () => {
    const minimum = measureSharedTerrainBorder(3, 0);
    assert.equal(minimum.heightSeamDifferences, 0);
    assert.equal(minimum.reorderedExact, true);
    assert.equal(minimum.adopted, false);
    assert.throws(() => measureSharedTerrainBorder(2, 0), RangeError);
    assert.throws(() => measureSharedTerrainBorder(4098, 0), RangeError);
    assert.throws(() => measureSharedTerrainBorder(3, -1), RangeError);
    assert.throws(() => measureSharedTerrainBorder(3, 1000001), RangeError);
});
