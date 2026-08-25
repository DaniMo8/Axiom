import assert from "node:assert/strict";
import test from "node:test";
import { composeTerrainBrushEdits } from "../src/terrain/terrain-brush.ts";
test("AX-TER-021 composes deterministic sculpt, flatten and smooth batches", () => {
    const sample = (x: number, z: number) => x * 10 + z * 5;
    const sculpt = composeTerrainBrushEdits(Object.freeze({ mode: "sculpt", centerX: 0, centerZ: 0, radius: 2, strength: 100,
        targetMillimetres: 0 }), sample), flatten = composeTerrainBrushEdits(Object.freeze({ mode: "flatten", centerX: 0, centerZ: 0,
        radius: 1, strength: 1, targetMillimetres: 50 }), sample), smooth = composeTerrainBrushEdits(Object.freeze({ mode: "smooth",
        centerX: 0, centerZ: 0, radius: 1, strength: 1, targetMillimetres: 0 }), sample);
    assert.equal(sculpt.length, 9);
    assert.equal(flatten.find(edit => edit.globalX === 0 && edit.globalZ === 0)!.deltaMillimetres, 50);
    assert.equal(smooth.find(edit => edit.globalX === 0 && edit.globalZ === 0), undefined);
});
test("AX-TER-021 rejects excessive radius before sampling", () => {
    let calls = 0;
    assert.throws(() => composeTerrainBrushEdits(Object.freeze({ mode: "sculpt", centerX: 0, centerZ: 0, radius: 500,
        strength: 1, targetMillimetres: 0 }), () => { calls += 1; return 0; }), RangeError);
    assert.equal(calls, 0);
});
