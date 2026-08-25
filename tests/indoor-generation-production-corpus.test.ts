import assert from "node:assert/strict";
import test from "node:test";
import { measureIndoorGenerationProduction } from "../experiments/indoor-generation-production-corpus.ts";
test("M28 production indoor solver beats geometry-first repair and verifies every publication", () => {
    const result = measureIndoorGenerationProduction(2000);
    assert.equal(result.solved, 2000);
    assert.equal(result.verified, 2000);
    assert.equal(result.replayExact, true);
    assert.ok(result.controlRate < result.solveRate);
    assert.ok(result.p95Milliseconds < 100);
    assert.ok(result.productP95Milliseconds < 10);
});
test("M28 production indoor corpus validates seed ceilings", () => {
    assert.throws(() => measureIndoorGenerationProduction(0), RangeError);
    assert.throws(() => measureIndoorGenerationProduction(100001), RangeError);
});
