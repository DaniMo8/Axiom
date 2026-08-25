import assert from "node:assert/strict";
import test from "node:test";
import { runEditorIsolationExperiment } from "../experiments/editor-isolation-lab.ts";
test("M21 research lab preserves state and bounds hierarchy filtering", () => {
    const report = runEditorIsolationExperiment(10000, 10, 5);
    assert.equal(report.stateHashesEqual, true);
    assert.equal(report.selectedFork, "copy-on-write");
    assert.ok(report.copyOnWriteRetainedBytes <= report.deepCloneRetainedBytes);
    assert.ok(report.hierarchyFilterP95Milliseconds <= 50);
    assert.ok(Object.isFrozen(report));
});
test("M21 research lab rejects limits before experiment ownership", () => {
    for (const input of [[0, 0, 5], [100001, 0, 5], [10, 11, 5], [10, 0, 4]])
        assert.throws(() => runEditorIsolationExperiment(...input), RangeError);
});
