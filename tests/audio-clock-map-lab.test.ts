import assert from "node:assert/strict";
import test from "node:test";
import { measureAudioClockMap } from "../experiments/audio-clock-map-lab.ts";
test("M33 clock map holds one-hour sync and recovers without bursts", () => {
    const result = measureAudioClockMap();
    assert.ok(result.maximumSyncErrorMilliseconds < 20);
    assert.equal(result.suspensionRecoveryBursts, 0);
    assert.equal(result.pitchChanges, 0);
});
test("M33 clock map covers minimum duration and rejects invalid limits", () => {
    assert.equal(measureAudioClockMap(60).durationSeconds, 60);
    assert.throws(() => measureAudioClockMap(59), RangeError);
    assert.throws(() => measureAudioClockMap(86401), RangeError);
    assert.throws(() => measureAudioClockMap(60.5), RangeError);
});
