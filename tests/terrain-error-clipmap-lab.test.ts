import assert from "node:assert/strict";
import test from "node:test";
import { measureTerrainClipmap } from "../experiments/terrain-error-clipmap-lab.ts";
test("M29 error clipmap reduces triangles at equal bounded image error", () => {
    const result = measureTerrainClipmap();
    assert.ok(result.triangleReduction >= .3);
    assert.ok(result.maximumInactivePixels <= 1);
    assert.ok(result.p95Milliseconds <= .5);
    assert.equal(result.hysteresisToggles, 0);
});
test("M29 error clipmap handles minimum and rejects invalid limits", () => {
    const minimum = measureTerrainClipmap(1);
    assert.ok(Number.isFinite(minimum.triangleReduction));
    assert.throws(() => measureTerrainClipmap(0), RangeError);
    assert.throws(() => measureTerrainClipmap(65537), RangeError);
    assert.throws(() => measureTerrainClipmap(1.5), RangeError);
});
