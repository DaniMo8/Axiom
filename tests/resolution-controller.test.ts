import test from "node:test";
import assert from "node:assert/strict";
import { createResolutionController, updateResolutionController } from "../src/render/resolution-controller.ts";
test("REN-001 validates ranges and quantizes initial scale", () => {
    assert.throws(() => createResolutionController(.1, 1, 1, 16, .1, 2, 5, 2), RangeError);
    assert.throws(() => createResolutionController(.5, 1, 1, 3, .1, 2, 5, 2), RangeError);
    assert.throws(() => createResolutionController(.5, 1, 1, 16, .6, 2, 5, 2), RangeError);
    const controller = createResolutionController(.5, 1, .94, 16, .1, 2, 5, 2);
    assert.ok(Math.abs(controller.scale - .9) < 1e-12);
});
test("REN-002 degrades quickly, cools down, and clamps", () => {
    const controller = createResolutionController(.5, 1, 1, 16, .25, 2, 5, 2);
    assert.equal(updateResolutionController(controller, 17, Number.NaN), 1);
    assert.equal(updateResolutionController(controller, 17, Number.NaN), .75);
    updateResolutionController(controller, 30, 30);
    assert.equal(updateResolutionController(controller, 30, 30), .5);
    updateResolutionController(controller, 30, 30);
    updateResolutionController(controller, 30, 30);
    assert.equal(controller.scale, .5);
});
test("REN-002 recovers slowly only when every available signal has headroom", () => {
    const controller = createResolutionController(.5, 1, .5, 20, .25, 1, 3, 1);
    updateResolutionController(controller, 10, 19);
    assert.equal(controller.headroomStreak, 0);
    for (let index = 0; index < 3; index += 1)
        updateResolutionController(controller, 10, 10);
    assert.equal(controller.scale, .75);
    for (let index = 0; index < 3; index += 1)
        updateResolutionController(controller, 10, Number.NaN);
    assert.equal(controller.scale, 1);
});
test("REN-002 rejects invalid samples without mutation and ignores neutral spikes", () => {
    const controller = createResolutionController(.5, 1, 1, 16, .25, 2, 4, 0);
    const before = { ...controller };
    assert.throws(() => updateResolutionController(controller, Infinity, Number.NaN), RangeError);
    assert.deepEqual(controller, before);
    updateResolutionController(controller, 17, Number.NaN);
    updateResolutionController(controller, 15, Number.NaN);
    assert.equal(controller.overloadStreak, 0);
    assert.equal(controller.scale, 1);
});
