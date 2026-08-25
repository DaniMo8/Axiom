import assert from "node:assert/strict";
import test from "node:test";
import { measureParticleCheckpoint } from "../experiments/particle-checkpoint-lab.ts";
test("M30 emitter checkpoint reconstructs exact state within byte and tick caps", () => {
    const result = measureParticleCheckpoint();
    assert.equal(result.reconstructionExact, true);
    assert.ok(result.checkpointFraction <= .1);
    assert.equal(result.replayTicks, 120);
});
test("M30 emitter checkpoint covers zero replay and rejects invalid limits", () => {
    assert.equal(measureParticleCheckpoint(1, 1, 0).reconstructionExact, true);
    assert.throws(() => measureParticleCheckpoint(0, 1, 0), RangeError);
    assert.throws(() => measureParticleCheckpoint(1, 0, 0), RangeError);
    assert.throws(() => measureParticleCheckpoint(1, 1, 121), RangeError);
});
