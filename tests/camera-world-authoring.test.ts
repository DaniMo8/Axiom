import assert from "node:assert/strict";
import test from "node:test";
import { setSceneAmbientHemisphere, setSceneCameraProjection, setSceneDistanceFog,
setSceneExposure, setSceneLightDirection, setSceneOrbitCamera, setScenePresentationScale, type SceneEngine } from "../src/app/scene-engine.ts";
function engine(): SceneEngine {
    return { destroyed: false, contextLost: false, cameraGeneration: 4, preparedCameraGeneration: 4,
        verticalFov: Math.PI / 3, nearPlane: .05, farPlane: 100, yaw: .55, pitch: .2, distance: 3.2,
        cameraTarget: new Float32Array(3), lightDirection: new Float32Array([0, -1, 0]),
        resolutionController: { scale: 1, overloadStreak: 2, headroomStreak: 3, cooldown: 4 }, exposure: 1,
        ambientSky: new Float32Array(3), ambientGround: new Float32Array(3), fogDensity: 0,
        fogColor: new Float32Array([.12, .16, .24]) } as unknown as SceneEngine;
}
test("APP-037 publishes projection state with one dirty generation and exact no-op", () => {
    const subject = engine();
    setSceneCameraProjection(subject, 90, .1, 1000);
    assert.equal(subject.verticalFov, Math.PI / 2);
    assert.equal(subject.nearPlane, .1);
    assert.equal(subject.farPlane, 1000);
    assert.equal(subject.cameraGeneration, 5);
    setSceneCameraProjection(subject, 90, .1, 1000);
    assert.equal(subject.cameraGeneration, 5);
});
test("APP-037 rejects depth and availability atomically", () => {
    const subject = engine(), before = [subject.verticalFov, subject.nearPlane, subject.farPlane, subject.cameraGeneration];
    for (const values of [[9, .1, 10], [60, 0, 10], [60, 1, 1], [60, .001, 10001]])
        assert.throws(() => setSceneCameraProjection(subject, values[0]!, values[1]!, values[2]!), RangeError);
    assert.deepEqual([subject.verticalFov, subject.nearPlane, subject.farPlane, subject.cameraGeneration], before);
    subject.contextLost = true;
    assert.throws(() => setSceneCameraProjection(subject, 60, .1, 10), Error);
});
test("APP-038 atomically publishes orbit target and canonicalizes negative zero", () => {
    const subject = engine();
    setSceneOrbitCamera(subject, -0, -0, 8, 1 / 3, -0, -4);
    assert.equal(Object.is(subject.yaw, -0), false);
    assert.equal(Object.is(subject.pitch, -0), false);
    assert.deepEqual(Array.from(subject.cameraTarget), [Math.fround(1 / 3), 0, -4]);
    assert.equal(subject.distance, 8);
    assert.equal(subject.cameraGeneration, 5);
    setSceneOrbitCamera(subject, 0, 0, 8, Math.fround(1 / 3), 0, -4);
    assert.equal(subject.cameraGeneration, 5);
    assert.throws(() => setSceneOrbitCamera(subject, 0, 2, 8, 0, 0, 0), RangeError);
});
test("APP-039 normalizes light direction and rejects zero without mutation", () => {
    const subject = engine();
    setSceneLightDirection(subject, 3, -4, 0);
    assert.deepEqual(Array.from(subject.lightDirection), [Math.fround(.6), Math.fround(-.8), 0]);
    const before = Array.from(subject.lightDirection);
    assert.throws(() => setSceneLightDirection(subject, 0, 0, 0), RangeError);
    assert.deepEqual(Array.from(subject.lightDirection), before);
    subject.destroyed = true;
    assert.throws(() => setSceneLightDirection(subject, 1, 0, 0), Error);
});
test("AX-APP-125 quantizes presentation scale without simulation mutation", () => {
    const subject = engine();
    assert.equal(setScenePresentationScale(subject, .81), .75);
    assert.equal(subject.resolutionController.scale, .75);
    assert.deepEqual([subject.resolutionController.overloadStreak, subject.resolutionController.headroomStreak,
        subject.resolutionController.cooldown], [0, 0, 0]);
    assert.throws(() => setScenePresentationScale(subject, .49), RangeError);
    assert.equal(subject.resolutionController.scale, .75);
    subject.destroyed = true;
    assert.throws(() => setScenePresentationScale(subject, 1), RangeError);
});
test("AX-APP-126 publishes bounded f32 exposure with exact no-op", () => {
    const subject = engine();
    setSceneExposure(subject, 1.25);
    assert.equal(subject.exposure, Math.fround(1.25));
    assert.equal(subject.cameraGeneration, 5);
    setSceneExposure(subject, 1.25);
    assert.equal(subject.cameraGeneration, 5);
    assert.throws(() => setSceneExposure(subject, 0), RangeError);
    assert.equal(subject.exposure, 1.25);
});
test("AX-APP-127 atomically publishes hemispheric irradiance", () => {
    const subject = engine();
    setSceneAmbientHemisphere(subject, .1, .2, .3, .01, .02, .03);
    assert.deepEqual([...subject.ambientSky], [Math.fround(.1), Math.fround(.2), Math.fround(.3)]);
    assert.equal(subject.cameraGeneration, 5);
    setSceneAmbientHemisphere(subject, .1, .2, .3, .01, .02, .03);
    assert.equal(subject.cameraGeneration, 5);
    const before = [...subject.ambientGround];
    assert.throws(() => setSceneAmbientHemisphere(subject, 0, 0, 0, 0, -1, 0), RangeError);
    assert.deepEqual([...subject.ambientGround], before);
});
test("AX-APP-128 atomically publishes scene-linear distance fog", () => {
    const subject = engine();
    setSceneDistanceFog(subject, .04, .2, .3, .4);
    assert.equal(subject.fogDensity, Math.fround(.04));
    assert.deepEqual([...subject.fogColor], [Math.fround(.2), Math.fround(.3), Math.fround(.4)]);
    assert.equal(subject.cameraGeneration, 5);
    setSceneDistanceFog(subject, .04, .2, .3, .4);
    assert.equal(subject.cameraGeneration, 5);
    const before = [subject.fogDensity, ...subject.fogColor];
    assert.throws(() => setSceneDistanceFog(subject, -1, 0, 0, 0), RangeError);
    assert.deepEqual([subject.fogDensity, ...subject.fogColor], before);
});
