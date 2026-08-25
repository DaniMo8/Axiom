import assert from "node:assert/strict";
import test from "node:test";
import { classifyLightOverlapCorpus } from "../src/render/light-overlap-corpus.ts";
test("AX-LGT-011 requires GPU evidence before changing renderer architecture", () => {
    const fallback = classifyLightOverlapCorpus(Object.freeze({
        timer: "cpu-finish-fallback",
        width: 640,
        height: 360,
        lightCount: 32,
        baselineP95Milliseconds: 0.4,
        overlapP95Milliseconds: 4,
    }));
    assert.equal(fallback.decision, "inconclusive");
    assert.equal(fallback.overlapRatio, 10);
});
test("AX-LGT-011 uses both absolute and relative measured gates", () => {
    const base = Object.freeze({
        timer: "gpu-disjoint-query" as const,
        width: 640,
        height: 360,
        lightCount: 32,
        baselineP95Milliseconds: 0.4,
    });
    assert.equal(classifyLightOverlapCorpus({ ...base, overlapP95Milliseconds: 1.5 }).decision, "retain-bounded-forward");
    assert.equal(classifyLightOverlapCorpus({ ...base, overlapP95Milliseconds: 2.1 }).decision, "research-forward-plus");
    assert.equal(classifyLightOverlapCorpus({ ...base, baselineP95Milliseconds: 0.2,
        overlapP95Milliseconds: 0.9 }).decision, "research-forward-plus");
});
test("AX-LGT-011 rejects malformed measurements", () => {
    assert.throws(() => classifyLightOverlapCorpus({
        timer: "gpu-disjoint-query",
        width: 0,
        height: 360,
        lightCount: 32,
        baselineP95Milliseconds: 0.4,
        overlapP95Milliseconds: 1,
    }), RangeError);
});
