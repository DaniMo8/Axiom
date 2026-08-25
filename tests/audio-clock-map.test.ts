import test from "node:test";
import assert from "node:assert/strict";
import { addAudioClockSample,
createAudioClockMap, destroyAudioClockMap, mapPerformanceToAudioTime, readAudioClockSnapshot } from "../src/audio/audio-clock-map.ts";
test("AX-AUD-014–018 fit drift, clamp scheduling, and reset discontinuities", () => {
    const map = createAudioClockMap();
    for (let index = 0; index < 16; index += 1)
        addAudioClockSample(map, index * 1000, index * 1.0001 + 2);
    const snapshot = readAudioClockSnapshot(map);
    assert.ok(Math.abs(snapshot.slope - .0010001) < 1e-12);
    assert.ok(Math.abs(mapPerformanceToAudioTime(map, 20000, 0) - 22.002) < 1e-9);
    assert.equal(mapPerformanceToAudioTime(map, 20000, 30), 30);
    addAudioClockSample(map, 16000, 3);
    assert.equal(readAudioClockSnapshot(map).resetCount, 1);
    assert.equal(readAudioClockSnapshot(map).sampleCount, 1);
    destroyAudioClockMap(map);
    destroyAudioClockMap(map);
    assert.equal(map.byteLength, 0);
});
test("AX-AUD-015/016 reject malformed and nonadvancing clocks atomically", () => {
    const map = createAudioClockMap();
    addAudioClockSample(map, 10, .01);
    const before = readAudioClockSnapshot(map);
    assert.throws(() => addAudioClockSample(map, 10, .02), /advance/u);
    assert.throws(() => addAudioClockSample(map, Number.NaN, .02), /invalid/u);
    assert.deepEqual(readAudioClockSnapshot(map), before);
    assert.throws(() => mapPerformanceToAudioTime(map, 1, -1), /invalid/u);
    destroyAudioClockMap(map);
});
