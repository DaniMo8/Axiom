import assert from "node:assert/strict";
import test from "node:test";
import { compileSceneLightSet, destroySceneLightSet, readSceneLightBudget, writeBoundedSceneLightBinding } from "../src/render/scene-light-authority.ts";
test("measured 256-light authored corpus remains bounded while renderer keeps three points", () => {
    const definitions = Object.freeze(Array.from({ length: 256 }, (_value, index) => Object.freeze({ id: `light.${index}`,
        kind: "point" as const, intensity: 1000, unit: "lumen" as const, colorTemperatureKelvin: 5000,
        rangeMetres: 20, outerConeDegrees: 0, shadow: "none" as const, enabled: true })));
    const placements = Object.freeze(definitions.map((light, index) => Object.freeze({ id: light.id,
        position: Object.freeze([index, 0, 0] as const), direction: Object.freeze([0, -1, 0] as const) })));
    const started = performance.now(), owner = compileSceneLightSet(definitions, 512), output = new Float32Array(24);
    const binding = writeBoundedSceneLightBinding(owner, placements, output), elapsed = performance.now() - started;
    assert.equal(binding.pointCount, 3);
    assert.equal(binding.droppedCount, 253);
    assert.equal(readSceneLightBudget(owner).overBudget, false);
    assert.ok(elapsed < 1000, `light corpus took ${elapsed} ms`);
    destroySceneLightSet(owner);
});
