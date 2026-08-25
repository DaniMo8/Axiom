import assert from "node:assert/strict";
import test from "node:test";
import { measureAudioResidency } from "../experiments/audio-residency-lab.ts";
test("M33 hybrid audio residency cuts memory within start-latency models", () => {
    const result = measureAudioResidency();
    assert.ok(result.memoryReduction >= .5);
    assert.ok(result.sfxStartP95Milliseconds <= 100);
    assert.ok(result.musicStartP95Milliseconds <= 500);
    assert.equal(result.cancellationExact, true);
    assert.equal(result.seekLoopExact, true);
});
test("M33 audio residency handles empty assets and validates limits", () => {
    assert.equal(measureAudioResidency(0, 0).memoryReduction, 0);
    assert.throws(() => measureAudioResidency(-1, 0), RangeError);
    assert.throws(() => measureAudioResidency(0, -1), RangeError);
    assert.throws(() => measureAudioResidency(10001, 0), RangeError);
});
