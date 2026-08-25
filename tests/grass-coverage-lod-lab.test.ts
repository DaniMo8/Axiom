import assert from "node:assert/strict";
import test from "node:test";
import { measureGrassCoverageLod } from "../experiments/grass-coverage-lod-lab.ts";
test("M31 grass LOD preserves coverage across presentation rates", () => {
    const result = measureGrassCoverageLod();
    assert.ok(result.geometryReduction >= .7);
    assert.ok(result.coverageError <= .05);
    assert.equal(result.presentationExact, true);
    assert.equal(result.temporalSelectionChanges, 0);
});
test("M31 grass LOD reports small-corpus non-adoption and validates limits", () => {
    assert.equal(measureGrassCoverageLod(1).adopted, false);
    assert.throws(() => measureGrassCoverageLod(0), RangeError);
    assert.throws(() => measureGrassCoverageLod(2000001), RangeError);
    assert.throws(() => measureGrassCoverageLod(1.5), RangeError);
});
