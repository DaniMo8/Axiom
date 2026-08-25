import assert from "node:assert/strict";
import test from "node:test";
import { measureMaterialMicrographs } from "../experiments/material-micrograph-lab.ts";
test("M29 material micrographs bound common operations variants and tolerance", () => {
    const result = measureMaterialMicrographs();
    assert.ok(result.qualifyingFraction >= .95);
    assert.ok(result.variantCount <= 32);
    assert.ok(result.maximumOutputError <= 1e-6);
    assert.ok(result.bytecodeBytes > 0);
});
test("M29 material micrographs handle minimum and reject invalid limits", () => {
    assert.equal(measureMaterialMicrographs(1).variantCount, 1);
    assert.throws(() => measureMaterialMicrographs(0), RangeError);
    assert.throws(() => measureMaterialMicrographs(10001), RangeError);
    assert.throws(() => measureMaterialMicrographs(1.5), RangeError);
});
