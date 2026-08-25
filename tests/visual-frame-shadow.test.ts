import assert from "node:assert/strict";
import test from "node:test";
import { compileTransientFramePlan, destroyTransientFramePlan,
readTransientFramePlanSnapshot, validateTransientFramePlan, writeTransientFrameSlots } from "../src/render/transient-frame-plan.ts";
import { createShadowCascadeScheduler, destroyShadowCascadeScheduler,
readShadowCascadeSnapshot, resetShadowCascadeScheduler, scheduleShadowCascadeUpdates } from "../src/render/shadow-cascade-scheduler.ts";
const resource = (id: string, firstPass: number, lastPass: number, format = "rgba16f") => Object.freeze({ id, format, width: 1024, height: 1024,
    samples: 1 as const, byteLength: 8388608, firstPass, lastPass });
test("AX-FRG-001–005 alias compatible non-overlapping lifetimes", () => {
    const plan = compileTransientFramePlan(Object.freeze([
        resource("a", 0, 1), resource("b", 2, 3), resource("c", 1, 2), resource("d", 4, 5, "depth24")
    ]));
    assert.equal(validateTransientFramePlan(plan), true);
    const slots = new Uint16Array(4);
    writeTransientFrameSlots(plan, slots);
    assert.deepEqual([...slots], [0, 0, 1, 2]);
    const snapshot = readTransientFramePlanSnapshot(plan);
    assert.equal(snapshot.slotCount, 3);
    assert.equal(snapshot.savedBytes, 8388608);
    destroyTransientFramePlan(plan);
    assert.equal(plan.byteLength, 0);
});
test("AX-FRG-001/002 reject malformed input and preserve output", () => {
    assert.throws(() => compileTransientFramePlan([resource("a", 0, 1)]), RangeError);
    const plan = compileTransientFramePlan(Object.freeze([resource("a", 0, 1)])), output = new Uint16Array(2).fill(9);
    assert.throws(() => writeTransientFrameSlots(plan, output), RangeError);
    assert.deepEqual([...output], [9, 9]);
});
test("AX-SHD-001–005 schedule mandatory near and bounded far cascades", () => {
    const owner = createShadowCascadeScheduler(Object.freeze([1, 4, 12]), .5), output = new Uint8Array(3);
    assert.equal(scheduleShadowCascadeUpdates(owner, Object.freeze([0, 0, 0]), output), 3);
    for (let frame = 0; frame < 12; frame += 1)
        scheduleShadowCascadeUpdates(owner, Object.freeze([.01, .01, .01]), output);
    assert.equal(output[0], 1);
    const snapshot = readShadowCascadeSnapshot(owner);
    assert.ok(snapshot.maximumLatency <= 11);
    resetShadowCascadeScheduler(owner);
    assert.equal(scheduleShadowCascadeUpdates(owner, Object.freeze([0, 0, 0]), output), 3);
    destroyShadowCascadeScheduler(owner);
    assert.equal(owner.closed, true);
});
test("AX-SHD-002 rejects atomically", () => {
    const owner = createShadowCascadeScheduler(Object.freeze([1, 4]), .5), output = new Uint8Array([7, 7]);
    assert.throws(() => scheduleShadowCascadeUpdates(owner, Object.freeze([0, Number.NaN]), output), RangeError);
    assert.deepEqual([...output], [7, 7]);
    assert.equal(readShadowCascadeSnapshot(owner).generation, 0);
});
