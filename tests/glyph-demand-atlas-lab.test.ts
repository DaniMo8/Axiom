import assert from "node:assert/strict";
import test from "node:test";
import { measureGlyphDemandAtlas } from "../experiments/glyph-demand-atlas-lab.ts";
test("M34 glyph demand atlas saves memory with bounded fallback generation", () => {
    const result = measureGlyphDemandAtlas();
    assert.ok(result.memoryReduction >= .5);
    assert.ok(result.firstUseMilliseconds < 16);
    assert.equal(result.missingGlyphFallback, true);
    assert.equal(result.withinResidencyCap, true);
});
test("M34 glyph atlas reports over-cap non-adoption and validates limits", () => {
    assert.equal(measureGlyphDemandAtlas(65536).adopted, false);
    assert.throws(() => measureGlyphDemandAtlas(0), RangeError);
    assert.throws(() => measureGlyphDemandAtlas(65537), RangeError);
    assert.throws(() => measureGlyphDemandAtlas(1.5), RangeError);
});
