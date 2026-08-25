import assert from "node:assert/strict";
import test from "node:test";
import { measurePortalAcousticRelevance } from "../experiments/portal-acoustic-relevance-lab.ts";
test("M33 portal acoustics reduce queries within loudness and door bounds", () => {
    const result = measurePortalAcousticRelevance();
    assert.ok(result.queryReduction >= .6);
    assert.ok(result.maximumLoudnessErrorDb <= 2);
    assert.ok(result.doorUpdateLatencyTicks <= 1);
});
test("M33 portal acoustics handle minimum and reject malformed limits", () => {
    assert.equal(measurePortalAcousticRelevance(1, 10).emitterCount, 1);
    assert.throws(() => measurePortalAcousticRelevance(0, 10), RangeError);
    assert.throws(() => measurePortalAcousticRelevance(1, 9), RangeError);
    assert.throws(() => measurePortalAcousticRelevance(1, 11), RangeError);
});
