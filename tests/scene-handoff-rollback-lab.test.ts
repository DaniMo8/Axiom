import assert from "node:assert/strict";
import test from "node:test";
import { simulateSceneHandoff, verifyAllHandoffFailures } from "../experiments/scene-handoff-rollback-lab.ts";
test("M28 handoff restores exact source/global state at every failure boundary", () => {
    assert.equal(verifyAllHandoffFailures(), true);
});
test("M28 handoff publishes only after first-tick success", () => {
    const result = simulateSceneHandoff(null, 256, 128);
    assert.equal(result.publishedScene, 2);
    assert.equal(result.globalFlags, 0b0111);
    assert.equal(result.sourceAlive, false);
    assert.equal(result.targetAlive, true);
    assert.ok(result.peakBytes <= result.allowedPeakBytes);
});
test("M28 post-publication cleanup failure retains both valid owners for retry", () => {
    const result = simulateSceneHandoff("cleanup");
    assert.equal(result.publishedScene, 2);
    assert.equal(result.globalFlags, 0b0111);
    assert.equal(result.sourceAlive, true);
    assert.equal(result.targetAlive, true);
    assert.equal(result.rolledBack, false);
    assert.equal(result.cleanupPending, true);
});
test("M28 handoff rejects malformed byte budgets and failure stages", () => {
    assert.throws(() => simulateSceneHandoff(null, 0, 1), RangeError);
    assert.throws(() => simulateSceneHandoff(null, 1, 0), RangeError);
    assert.throws(() => simulateSceneHandoff("unknown" as never), RangeError);
});
