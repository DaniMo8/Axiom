import assert from "node:assert/strict";
import test from "node:test";
import { createVisualQualityGovernor, destroyVisualQualityGovernor, readVisualQualitySnapshot,
setVisualQualityTier, updateVisualQualityGovernor, writeVisualQualityProfile } from "../src/render/visual-quality-governor.ts";
const sample
= (cpuMs: number, gpuMs: number, gpuBytes = 1, overflowCount = 0, visible = true) => Object.freeze({ cpuMs, gpuMs, gpuBytes, overflowCount, visible });
test("AX-QLT-001–006 degrade, recover, lock tiers, and publish profiles", () => {
    const owner = createVisualQualityGovernor("showcase", false);
    assert.equal(owner.level, 2);
    for (let index = 0; index < 3; index += 1)
        updateVisualQualityGovernor(owner, sample(7, 15));
    assert.equal(owner.level, 1);
    for (let index = 0; index < 60; index += 1)
        updateVisualQualityGovernor(owner, sample(1, 1));
    for (let index = 0; index < 120; index += 1)
        updateVisualQualityGovernor(owner, sample(1, 1));
    assert.equal(owner.level, 2);
    setVisualQualityTier(owner, "safe", true);
    assert.equal(owner.level, 0);
    const profile = new Float32Array(10);
    assert.equal(writeVisualQualityProfile(owner, profile), 10);
    assert.deepEqual([...profile], [.5, 1, 512, 12, 2, 8, .25, 8, 4, 0]);
    assert.equal(readVisualQualitySnapshot(owner).reducedMotion, true);
    setVisualQualityTier(owner, "showcase", false);
    assert.equal(owner.level, 2);
    destroyVisualQualityGovernor(owner);
    assert.equal(owner.byteLength, 0);
    assert.throws(() => readVisualQualitySnapshot(owner), TypeError);
});
test("AX-QLT-002 handles emergencies, hidden tabs, NaN GPU, and rollback", () => {
    const owner = createVisualQualityGovernor("balanced", false), generation = owner.generation;
    assert.equal(updateVisualQualityGovernor(owner, sample(60000, Number.NaN, 1, 0, false)), 1);
    assert.equal(owner.generation, generation);
    assert.equal(updateVisualQualityGovernor(owner, sample(1, 1, 1, 1)), 0);
    const before = readVisualQualitySnapshot(owner);
    assert.throws(() => updateVisualQualityGovernor(owner, { cpuMs: -1, gpuMs: 0, gpuBytes: 0, overflowCount: 0, visible: true }), RangeError);
    assert.deepEqual(readVisualQualitySnapshot(owner), before);
});
test("AX-QLT-001/004 reject hostile definitions and outputs", () => {
    assert.throws(() => createVisualQualityGovernor("ultra" as never, false), RangeError);
    const owner = createVisualQualityGovernor("safe", false), output = new Float32Array(9).fill(4);
    assert.throws(() => writeVisualQualityProfile(owner, output), RangeError);
    assert.ok(output.every(value => value === 4));
    assert.throws(() => destroyVisualQualityGovernor(Object.freeze({}) as never), TypeError);
});
