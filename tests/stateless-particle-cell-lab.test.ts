import assert from "node:assert/strict";
import test from "node:test";
import { measureStatelessParticleCells } from "../experiments/stateless-particle-cell-lab.ts";
test("M30 stateless cells save memory and match stateful presentation traces", () => {
    const result = measureStatelessParticleCells();
    assert.ok(result.memoryReduction >= .9);
    assert.equal(result.traceHashesExact, true);
    assert.equal(result.maximumPositionError, 0);
});
test("M30 stateless cells handle minimum and reject invalid limits", () => {
    assert.equal(measureStatelessParticleCells(1).traceHashesExact, true);
    assert.throws(() => measureStatelessParticleCells(0), RangeError);
    assert.throws(() => measureStatelessParticleCells(1000001), RangeError);
    assert.throws(() => measureStatelessParticleCells(1.5), RangeError);
});
