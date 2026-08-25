import assert from "node:assert/strict";
import test from "node:test";
import { compileSceneLightSet, decodeSceneLightDefinitions, destroySceneLightSet, encodeSceneLightDefinitions,
readSceneLightBudget, writeBoundedSceneLightBinding, writeSceneLightDebugRecords } from "../src/render/scene-light-authority.ts";
const definitions = Object.freeze([
    Object.freeze({ id: "sun", kind: "directional" as const, intensity: 100000, unit: "lux" as const,
        colorTemperatureKelvin: 5600, rangeMetres: 0, outerConeDegrees: 0, shadow: "dynamic" as const, enabled: true }),
    Object.freeze({ id: "lamp", kind: "point" as const, intensity: 800, unit: "lumen" as const,
        colorTemperatureKelvin: 3200, rangeMetres: 12, outerConeDegrees: 0, shadow: "static" as const, enabled: true }),
    Object.freeze({ id: "fill", kind: "environment" as const, intensity: 1, unit: "ev" as const,
        colorTemperatureKelvin: 6500, rangeMetres: 0, outerConeDegrees: 0, shadow: "none" as const, enabled: true })
]);
test("AX-LGT-003–005 compile typed lights with measurable budgets", () => {
    const owner = compileSceneLightSet(definitions, 16);
    const budget = readSceneLightBudget(owner);
    assert.deepEqual({ count: budget.enabledCount, shadows: budget.shadowCount }, { count: 3, shadows: 2 });
    assert.equal(budget.overBudget, false);
    const output = new Float32Array(24);
    assert.equal(writeSceneLightDebugRecords(owner, output), 3);
    assert.deepEqual([...output.slice(0, 2)], [0, 100000]);
    destroySceneLightSet(owner);
    assert.throws(() => readSceneLightBudget(owner));
});
test("AX-LGT-003 rejects unit/kind mismatch and duplicate IDs", () => {
    assert.throws(() => compileSceneLightSet(Object.freeze([Object.freeze({ ...definitions[0]!, unit: "lumen" as const })]), 4));
    assert.throws(() => compileSceneLightSet(Object.freeze([definitions[1]!, definitions[1]!]), 4));
});
test("AX-LGT-008–010 canonically roundtrip scene lights", () => {
    assert.deepEqual(decodeSceneLightDefinitions(encodeSceneLightDefinitions(definitions)), definitions);
    assert.throws(() => decodeSceneLightDefinitions(new TextEncoder().encode('{"version":2,"lights":[]}')));
});
test("AX-LGT-007 binds spot, emissive, and environment paths", () => {
    const extras = Object.freeze([
        Object.freeze({ id: "spot", kind: "spot" as const, intensity: 900, unit: "lumen" as const, colorTemperatureKelvin: 4000,
            rangeMetres: 20, outerConeDegrees: 30, shadow: "dynamic" as const, enabled: true }),
        Object.freeze({ id: "glow", kind: "emissive" as const, intensity: 5, unit: "nit" as const, colorTemperatureKelvin: 5000,
            rangeMetres: 0, outerConeDegrees: 0, shadow: "none" as const, enabled: true }),
        Object.freeze({ id: "sky", kind: "environment" as const, intensity: 2, unit: "ev" as const, colorTemperatureKelvin: 6500,
            rangeMetres: 0, outerConeDegrees: 0, shadow: "none" as const, enabled: true })
    ]), owner = compileSceneLightSet(extras,
    32), placements = Object.freeze(extras.map(light => Object.freeze({ id: light.id, position: Object.freeze([0, 1, 0] as const),
        direction: Object.freeze([0, -1, 0] as const) }))), receipt = writeBoundedSceneLightBinding(owner, placements, new Float32Array(24));
    assert.equal(receipt.spotCount, 1);
    assert.equal(receipt.emissiveIntensity, 5);
    assert.equal(receipt.environmentExposure, 4);
    assert.equal(receipt.droppedCount, 0);
    destroySceneLightSet(owner);
});
