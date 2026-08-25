import assert from "node:assert/strict";
import test from "node:test";
import { setSceneMaterialFactorOverride } from "../src/app/scene-runtime.ts";
test("AX-APP-388 publishes and clears bounded material factors", () => {
    const engine = { destroyed: false, asset: { materials: [{}] }, materialFactorOverrides: new Float32Array(9).fill(Number.NaN),
        cameraGeneration: 1 };
    setSceneMaterialFactorOverride(engine as never, 0, Object.freeze([.1, .2, .3, 1]), .4, .5, Object.freeze([1, 2, 3]));
    assert.deepEqual(Array.from(engine.materialFactorOverrides), Array.from(new Float32Array([.1, .2, .3, 1, .4, .5, 1, 2, 3])));
    setSceneMaterialFactorOverride(engine as never, 0, null, 0, 0, Object.freeze([0, 0, 0]));
    assert.ok(engine.materialFactorOverrides.every(Number.isNaN));
    assert.throws(() => setSceneMaterialFactorOverride(engine as never, 0, Object.freeze([2, 0, 0, 1]), 0, 0, Object.freeze([0, 0, 0])), /invalid/u);
});
