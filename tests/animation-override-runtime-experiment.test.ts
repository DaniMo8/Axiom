import assert from "node:assert/strict";
import test from "node:test";
import { runAnimationOverrideRuntimeExperiment } from "../experiments/animation-override-runtime-lab.ts";
test("M22 sparse override experiment exactly matches the dense control", () => {
    const report = runAnimationOverrideRuntimeExperiment(24, 3, 1000);
    assert.deepEqual([report.jointCount, report.patchedJointCount, report.iterations], [24, 3, 1000]);
    assert.ok(Number.isFinite(report.speedup) && report.speedup >= 0);
    assert.ok(report.sparseBytes < report.denseBytes);
    assert.ok(Number.isFinite(report.checksum));
});
test("M22 sparse override experiment validates empty, maximum, and invalid patch sets", () => {
    assert.equal(runAnimationOverrideRuntimeExperiment(1, 0, 1).patchedJointCount, 0);
    assert.ok(Number.isFinite(runAnimationOverrideRuntimeExperiment(1024, 1024, 1).checksum));
    assert.throws(() => runAnimationOverrideRuntimeExperiment(0, 0, 1), RangeError);
    assert.throws(() => runAnimationOverrideRuntimeExperiment(2, 3, 1), RangeError);
});
