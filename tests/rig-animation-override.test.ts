import assert from "node:assert/strict";
import test from "node:test";
import { createRigAnimationOverrideLayer,
destroyRigAnimationOverrideLayer, readRigAnimationOverrideSnapshot, rebaseRigAnimationOverrideLayer, removeAnimationEventMarker,
setAnimationClipOverride, setAnimationEventMarker, setAnimationJointMask, setRigJointOverride } from "../src/assets/rig-animation-override.ts";
const assetId = "a".repeat(32), topology = "1".repeat(64), rest = "2".repeat(64);
const eventId = (value: number): string => value.toString(16).padStart(32, "0");
test("ADB-036 creates a neutral independently owned override layer", () => {
    const durations = new Float32Array([2, 3]), layer = createRigAnimationOverrideLayer(assetId, topology, rest, 3, durations);
    durations.fill(99);
    assert.deepEqual([layer.jointCount, layer.clipCount, layer.eventCount, layer.generation], [3, 2, 0, 0]);
    assert.deepEqual(readRigAnimationOverrideSnapshot(layer), { baseAssetId: assetId, topologyHash: topology, restHash: rest,
        generation: 0, joints: [], clips: [], masks: [], events: [] });
});
test("ADB-037 canonicalizes quaternion sign, Float32 values, negative scale, and no-ops", () => {
    const layer = createRigAnimationOverrideLayer(assetId, topology, rest, 2, new Float32Array());
    setRigJointOverride(layer, 1, "Hand", .1, 0, -0, -0, -0, -0, -1, -1, 1, 2);
    const snapshot = readRigAnimationOverrideSnapshot(layer);
    assert.equal(layer.generation, 1);
    assert.equal(snapshot.joints[0]!.name, "Hand");
    assert.deepEqual(snapshot.joints[0]!.rotation, [0, 0, 0, 1]);
    assert.deepEqual(snapshot.joints[0]!.scale, [-1, 1, 2]);
    setRigJointOverride(layer, 1, "Hand", .1, 0, 0, 0, 0, 0, 1, -1, 1, 2);
    assert.equal(layer.generation, 1);
    assert.throws(() => setRigJointOverride(layer, 0, " padded ", 0, 0, 0, 0, 0, 0, 1, 1, 1, 1), RangeError);
});
test("ADB-038/039 own trims, loop/root policy, masks, and event-safe boundaries", () => {
    const layer = createRigAnimationOverrideLayer(assetId, topology, rest, 2, new Float32Array([4]));
    setAnimationClipOverride(layer, 0, 1, 3, true, 5);
    setAnimationJointMask(layer, 0, 1, .25);
    setAnimationEventMarker(layer, eventId(1), 0, 2, "Footstep");
    assert.throws(() => setAnimationClipOverride(layer, 0, 2.5, 3, true, 5), /excludes/);
    const snapshot = readRigAnimationOverrideSnapshot(layer);
    assert.deepEqual(snapshot.clips, [{ clip: 0, startSeconds: 1, endSeconds: 3, loop: true, rootMotionAxes: 5 }]);
    assert.deepEqual(snapshot.masks, [{ clip: 0, joint: 1, weight: .25 }]);
});
test("ADB-040/041 preserve stable event order through replace and remove", () => {
    const layer = createRigAnimationOverrideLayer(assetId, topology, rest, 1, new Float32Array([2]));
    setAnimationEventMarker(layer, eventId(1), 0, .5, "A");
    setAnimationEventMarker(layer, eventId(2), 0, 1, "B");
    setAnimationEventMarker(layer, eventId(1), 0, .75, "Changed");
    assert.deepEqual(readRigAnimationOverrideSnapshot(layer).events.map(event => event.eventId), [eventId(1), eventId(2)]);
    assert.equal(removeAnimationEventMarker(layer, eventId(1)), true);
    assert.equal(removeAnimationEventMarker(layer, eventId(1)), false);
    assert.deepEqual([layer.eventCount, layer.generation], [1, 4]);
});
test("ADB-042 atomically rebases joint overrides and every clip mask", () => {
    const layer = createRigAnimationOverrideLayer(assetId, topology, rest, 3, new Float32Array([2]));
    setRigJointOverride(layer, 0, "Root", 1, 0, 0, 0, 0, 0, 1, 1, 1, 1);
    setRigJointOverride(layer, 2, "Hand", 0, 2, 0, 0, 0, 0, 1, 1, 1, 1);
    setAnimationJointMask(layer, 0, 2, .5);
    const beforeFailure = readRigAnimationOverrideSnapshot(layer);
    assert.throws(() => rebaseRigAnimationOverrideLayer(layer, "3".repeat(64), "4".repeat(64), new Uint16Array([2, 2, 0]), false), RangeError);
    assert.deepEqual(readRigAnimationOverrideSnapshot(layer), beforeFailure);
    assert.throws(() => rebaseRigAnimationOverrideLayer(layer, "3".repeat(64), "4".repeat(64), new Uint16Array([2, 0, 1]), false), RangeError);
    rebaseRigAnimationOverrideLayer(layer, "3".repeat(64), "4".repeat(64), new Uint16Array([2, 0, 1]), true);
    const rebased = readRigAnimationOverrideSnapshot(layer);
    assert.deepEqual(rebased.joints.map(joint => [joint.joint, joint.name]), [[1, "Hand"], [2, "Root"]]);
    assert.deepEqual(rebased.masks, [{ clip: 0, joint: 1, weight: .5 }]);
});
test("ADB-036/040 support maximum joint×clip and event capacities", () => {
    const layer = createRigAnimationOverrideLayer(assetId, topology, rest, 1024, new Float32Array(256).fill(1));
    setAnimationJointMask(layer, 255, 1023, 0);
    for (let event = 0; event < 1024; event += 1)
        setAnimationEventMarker(layer, eventId(event), event % 256, .5, "E");
    assert.deepEqual([layer.jointCount, layer.clipCount, layer.eventCount], [1024, 256, 1024]);
    assert.throws(() => setAnimationEventMarker(layer, eventId(1024), 0, .5, "overflow"), RangeError);
    destroyRigAnimationOverrideLayer(layer);
});
test("ADB-044 releases all ownership and rejects closed or foreign layers", () => {
    const layer = createRigAnimationOverrideLayer(assetId, topology, rest, 1, new Float32Array([1]));
    destroyRigAnimationOverrideLayer(layer);
    destroyRigAnimationOverrideLayer(layer);
    assert.deepEqual([layer.closed, layer.jointCount, layer.clipCount, layer.eventCount, layer.generation,
        layer.baseAssetId, layer.topologyHash, layer.restHash], [true, 0, 0, 0, 0, "", "", ""]);
    assert.throws(() => readRigAnimationOverrideSnapshot(layer), TypeError);
    assert.throws(() => destroyRigAnimationOverrideLayer(Object.freeze({}) as typeof layer), TypeError);
});
