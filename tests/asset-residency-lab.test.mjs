import assert from "node:assert/strict";
import test from "node:test";
import { runAssetResidencyExperiment } from "../experiments/asset-residency-lab.ts";
test("M22 residency experiment applies the published adoption gates deterministically", () => {
    const first = runAssetResidencyExperiment(512, 50000, 33554432), second = runAssetResidencyExperiment(512, 50000, 33554432);
    assert.deepEqual(first, second);
    assert.equal(first.stallImprovementRatio >= .25 && first.evictionChurnRatio <= .05, first.adopted);
    assert.ok(first.lruEvictions > 0);
    assert.ok(first.valueEvictions > 0);
});
test("M22 residency experiment rejects invalid bounds", () => {
    assert.throws(() => runAssetResidencyExperiment(31, 50000, 33554432), RangeError);
    assert.throws(() => runAssetResidencyExperiment(512, 511, 33554432), RangeError);
    assert.throws(() => runAssetResidencyExperiment(512, 50000, 1024), RangeError);
});
