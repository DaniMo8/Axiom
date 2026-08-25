import assert from "node:assert/strict";
import test from "node:test";
import { runAssetCatalogExperiment } from "../experiments/asset-catalog-lab.ts";
test("M22 catalog lab shares duplicate sources and preserves every failed transaction", () => {
    const report = runAssetCatalogExperiment(10000, 100, 16);
    assert.equal(report.naiveSourceBytes, 40960000);
    assert.equal(report.sharedSourceBytes, 409600);
    assert.equal(report.byteSavingRatio, .99);
    assert.ok(report.invalidatedCount > 1 && report.invalidatedCount < report.entryCount);
    assert.equal(report.atomicFailures, 16);
    assert.equal(report.generationAfter, report.generationBefore + 1);
    assert.ok(report.deterministicHash > 0);
});
test("M22 catalog lab is structurally deterministic and rejects invalid limits", () => {
    const first = runAssetCatalogExperiment(1024, 32, 8), second = runAssetCatalogExperiment(1024, 32, 8);
    assert.equal(first.deterministicHash, second.deterministicHash);
    assert.equal(first.invalidatedCount, second.invalidatedCount);
    for (const input of [[1, 1, 1], [100, 0, 1], [100, 101, 1], [100, 10, 0], [100001, 1, 1]])
        assert.throws(() => runAssetCatalogExperiment(...input), RangeError);
});
