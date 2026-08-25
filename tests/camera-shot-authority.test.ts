import test from "node:test";
import assert from "node:assert/strict";
import { compileCameraShots,
copyCameraShotDefinitions, destroyCameraShotAuthority, sampleCameraShot, sampleLayeredCameraShot } from "../src/scene/camera-shot-authority.ts";
const shot = Object.freeze({ id: "10000000000000000000000000000000", name: "Opening",
    lens: Object.freeze({ focalLengthMm: 50, sensorWidthMm: 36, aperture: 2.8, focusDistance: 10, exposureEv: 1, safeFrame: .9 }),
    transition: Object.freeze({ kind: "ease" as const, durationSeconds: 2 }),
    shake: Object.freeze({ translationAmplitude: 0, rotationAmplitude: 0, frequencyHz: 0 }),
    rail: Object.freeze([Object.freeze([0, 1, 2] as const), Object.freeze([10, 1, 2] as const)]) });
test("AX-CAM-007..010 own, sample, copy and release authored camera shots", () => {
    const owner = compileCameraShots(Object.freeze([shot])), sample = sampleCameraShot(owner, shot.id, .5);
    assert.deepEqual(sample.position, [5, 1, 2]);
    assert.equal(sample.transitionWeight, .5);
    const copy = copyCameraShotDefinitions(owner);
    assert.deepEqual(copy, [shot]);
    assert.notEqual(copy[0], shot);
    destroyCameraShotAuthority(owner);
    assert.equal(owner.shotCount, 0);
    assert.throws(() => sampleCameraShot(owner, shot.id, 0), /unavailable/u);
});
test("AX-CAM-011 consumes bounded layered runtime shake", () => {
    const owner = compileCameraShots(Object.freeze([Object.freeze({ ...shot,
            shake: Object.freeze({ translationAmplitude:
            1, rotationAmplitude: .1, frequencyHz: 2 }) })])), sample = sampleLayeredCameraShot(owner, shot.id, .25, Object.freeze([.5, .25]));
    assert.notDeepEqual(sample.position, shot.rail[0]);
    assert.ok(Number.isFinite(sample.verticalFovRadians));
    destroyCameraShotAuthority(owner);
});
