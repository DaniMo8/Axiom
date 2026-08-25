import assert from "node:assert/strict";
import test from "node:test";
import { compileSceneLightSet, destroySceneLightSet, writeBoundedSceneLightBinding } from "../src/render/scene-light-authority.ts";
const light = (id: string, kind: "directional" | "point", intensity: number) => Object.freeze({ id, kind, intensity,
    unit: kind === "directional" ? "lux" as const : "lumen" as const, colorTemperatureKelvin: 5000,
    rangeMetres: kind === "point" ? 10 : 0, outerConeDegrees: 0, shadow: "none" as const, enabled: true });
test("AX-LGT-007 binds one sun and three points with explicit overflow", () => {
    const owner = compileSceneLightSet(Object.freeze([
        light("sun", "directional", 100000), light("a", "point", 100), light("b", "point", 200),
        light("c", "point", 300), light("d", "point", 400)
    ]), 32), output = new Float32Array(24);
    const placements = Object.freeze(["sun", "a", "b", "c", "d"].map((id, index) => Object.freeze({ id,
        position: Object.freeze([index, 2, 3] as const), direction: Object.freeze([0, -1, 0] as const) })));
    const receipt = writeBoundedSceneLightBinding(owner, placements, output);
    assert.deepEqual({ points: receipt.pointCount, dropped: receipt.droppedCount }, { points: 3, dropped: 1 });
    assert.equal(receipt.directionalIntensity, 3);
    assert.equal(output[0], 1);
    assert.equal(output[8], 3);
    destroySceneLightSet(owner);
});
