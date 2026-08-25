import assert from "node:assert/strict";
import test from "node:test";
import { composeViewportSpatialDraft } from "../src/world/viewport-spatial-draft.ts";
const point = (x: number, y: number, z: number) => Object.freeze([x, y, z] as const);
test("AX-WLD-037 normalizes volume bounds and preserves path order", () => {
    const volume = composeViewportSpatialDraft("volume", Object.freeze([point(4, 5, 6), point(-1, 2, 3)]));
    assert.deepEqual(volume.minimum, [-1, 2, 3]);
    assert.deepEqual(volume.maximum, [4, 5, 6]);
    const path = composeViewportSpatialDraft("path", Object.freeze([point(0, 0, 0), point(2, 0, 0), point(1, 0, 0)]));
    assert.equal(path.points[2]![0], 1);
});
test("AX-WLD-037 rejects flat volumes and repeated path points", () => {
    assert.throws(() => composeViewportSpatialDraft("volume", Object.freeze([point(0, 0, 0), point(1, 0, 1)])), /extent/u);
    assert.throws(() => composeViewportSpatialDraft("path", Object.freeze([point(0, 0, 0), point(0, 0, 0)])), /distinct/u);
});
