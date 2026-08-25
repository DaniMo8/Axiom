import assert from "node:assert/strict";
import test from "node:test";
import { measureVoiceScheduler } from "../experiments/audio-voice-scheduler-lab.ts";
test("M33 perceptual voice scheduling retains protected events but misses gates", () => {
    const result = measureVoiceScheduler();
    assert.ok(result.protectedScheduled > result.protectedControl);
    assert.ok(result.qualityImprovement > 0);
    assert.equal(result.reorderedExact, true);
    assert.ok(Number.isFinite(result.milliseconds));
    assert.equal(result.adopted, false);
});
test("M33 voice scheduling handles full capacity and validates limits", () => {
    assert.equal(measureVoiceScheduler(10, 10).reorderedExact, true);
    assert.throws(() => measureVoiceScheduler(0, 1), RangeError);
    assert.throws(() => measureVoiceScheduler(10, 0), RangeError);
    assert.throws(() => measureVoiceScheduler(10, 11), RangeError);
});
