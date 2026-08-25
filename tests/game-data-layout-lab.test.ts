import assert from "node:assert/strict";
import test from "node:test";
import { measureDerivedDirtyDag, measureDirtyFrontier, measureGameDataLayout } from "../experiments/game-data-layout-lab.ts";
test("M24 layout lab preserves exact values and applies the measured byte crossover", () => {
    const results = measureGameDataLayout(10000, 2);
    assert.deepEqual(results.map((result) => result.occupancy), [0.01, 0.1, 0.25, 0.5, 1]);
    for (const result of results)
        assert.equal(result.denseChecksum, result.sparseChecksum);
    assert.deepEqual(results.map((result) => result.selected), ["sparse", "sparse", "sparse", "sparse", "dense"]);
    assert.ok(results[0]!.selectedBytes < results[0]!.denseBytes * 0.2);
    assert.equal(results[4]!.denseBytes, results[4]!.selectedBytes);
    assert.ok(results[3]!.selectedBytes < results[3]!.denseBytes);
});
test("M24 dirty frontier visits only stamped roots and has exact full-work fallback", () => {
    const sparse = measureDirtyFrontier(100000, 1000);
    assert.equal(sparse.frontierEvaluations, 1000);
    assert.equal(sparse.fullEvaluations / sparse.frontierEvaluations, 100);
    const full = measureDirtyFrontier(100000, 100000);
    assert.equal(full.frontierEvaluations, full.fullEvaluations);
    assert.ok(Number.isFinite(full.checksum));
});
test("M24 derived frontier exactly matches topological full recomputation", () => {
    const sparse = measureDerivedDirtyDag(10000, 100);
    assert.equal(sparse.frontierChecksum, sparse.fullChecksum);
    assert.ok(sparse.frontierEvaluations < sparse.fullEvaluations);
    const full = measureDerivedDirtyDag(10000, 10000);
    assert.equal(full.frontierChecksum, full.fullChecksum);
    assert.equal(full.frontierEvaluations, full.fullEvaluations);
});
test("M24 layout lab rejects malformed and excessive limits", () => {
    assert.throws(() => measureGameDataLayout(0), RangeError);
    assert.throws(() => measureGameDataLayout(1, 0), RangeError);
    assert.throws(() => measureDirtyFrontier(10, 11), RangeError);
    assert.throws(() => measureDirtyFrontier(Number.NaN, 1), RangeError);
    assert.throws(() => measureDerivedDirtyDag(10, -1), RangeError);
});
