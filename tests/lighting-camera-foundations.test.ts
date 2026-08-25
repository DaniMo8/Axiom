import assert from "node:assert/strict";
import test from "node:test";
import { writeOrbitPointLightRig, writePointLightRig } from "../src/render/point-light-rig.ts";
import { sampleOrbitShowcaseTrack, writeEnclosingWorldSphere, writePerspectiveSphereFit } from "../src/scene/showcase-camera.ts";
import { setSceneClearColor, setSceneDirectionalLightIntensity, setScenePointLightRig, setSceneViewportInteractionEnabled } from "../src/app/scene-engine.ts";
test("AX-LGT-001 packs linear lights, clears unused slots, and rejects atomically", () => {
    const output = new Float32Array(24).fill(7), light = Object.freeze({ position: Object.freeze([1, -0, 3]) as readonly [
            number,
            number,
            number
        ],
        colorSrgb: Object.freeze([1, .04045, 0]) as readonly [
            number,
            number,
            number
        ], intensityCandela: 9, range: 12 });
    assert.equal(writePointLightRig(output, Object.freeze([light])), output);
    assert.deepEqual([...output.slice(0, 4)], [1, 0, 3, 12]);
    assert.equal(output[12], 1);
    assert.ok(Math.abs(output[13]! - .0031308) < 1e-6);
    assert.equal(output[15], 9);
    assert.deepEqual([...output.slice(4, 12)], new Array(8).fill(0));
    assert.deepEqual([...output.slice(16)], new Array(8).fill(0));
    const before = output.slice();
    assert.throws(() => writePointLightRig(output, Object.freeze([{ ...light, range: 0 }])), RangeError);
    assert.deepEqual(output, before);
});
test("AX-APP-147/148 lock interaction and copy point-light authority atomically", () => {
    const engine = { destroyed: false, interactionEnabled: true, dragMode: 2, pointLightData: new Float32Array(24),
        pointLightCount: 0, cameraGeneration: 1 };
    setSceneViewportInteractionEnabled(engine as never, false);
    assert.equal(engine.interactionEnabled, false);
    assert.equal(engine.dragMode, 0);
    const packed = writeOrbitPointLightRig(new Float32Array(24), 0, 0, 0, 2, 1, false);
    setScenePointLightRig(engine as never, packed, 2);
    packed.fill(0);
    assert.equal(engine.pointLightCount, 2);
    assert.notEqual(engine.pointLightData[0], 0);
    const before = engine.pointLightData.slice();
    assert.throws(() => setScenePointLightRig(engine as never, new Float32Array(24).fill(1), 1), RangeError);
    assert.deepEqual(engine.pointLightData, before);
});
test("AX-LGT-002 is periodic, reduced-motion fixed, and phase-separated", () => {
    const a = writeOrbitPointLightRig(new Float32Array(24), 0, 1, 0, 2, 0, false), b = new Float32Array(24);
    writeOrbitPointLightRig(b, 0, 1, 0, 2, 0, true);
    assert.deepEqual(a, b);
    assert.notDeepEqual([...a.slice(0, 3)], [...a.slice(4, 7)]);
    assert.deepEqual([...a.slice(8, 12), ...a.slice(20, 24)], new Array(8).fill(0));
    assert.throws(() => writeOrbitPointLightRig(new Float32Array(24), 0, 0, 0, 0, 0, false), RangeError);
});
test("AX-APP-150/151 disable global light and publish opaque black atomically", () => {
    const engine = { destroyed: false, directionalLightIntensity: 3, clearColor: new Float32Array([1, 1, 1, 1]) };
    setSceneDirectionalLightIntensity(engine as never, 0);
    setSceneClearColor(engine as never, 0, 0, 0, 1);
    assert.equal(engine.directionalLightIntensity, 0);
    assert.deepEqual([...engine.clearColor], [0, 0, 0, 1]);
    assert.throws(() => setSceneDirectionalLightIntensity(engine as never, -1), RangeError);
    assert.throws(() => setSceneClearColor(engine as never, 0, 0, 0, 2), RangeError);
    assert.deepEqual([...engine.clearColor], [0, 0, 0, 1]);
});
test("AX-CAM-003 contains disjoint and nested spheres and preserves failed output", () => {
    const centers = new Float32Array([0, 0, 0, 10, 0, 0, 2, 0, 0]), radii = new Float32Array([1, 1, .5]), out = new Float64Array(4);
    writeEnclosingWorldSphere(out, centers, radii, 3);
    for (let index = 0; index < 3; index += 1)
        assert.ok(Math.hypot(centers[index * 3]! - out[0]!, centers[index * 3 + 1]! - out[1]!, centers[index * 3 + 2]! - out[2]!)
            + radii[index]! <= out[3]! + 1e-9);
    const before = out.slice();
    radii[1] = Number.NaN;
    assert.throws(() => writeEnclosingWorldSphere(out, centers, radii, 3), RangeError);
    assert.deepEqual(out, before);
});
test("AX-CAM-004 fits portrait/landscape and AX-CAM-005 is periodic/static", () => {
    const sphere = new Float64Array([1, 2, 3, 2]), portrait = new Float64Array(6), landscape = new Float64Array(6);
    writePerspectiveSphereFit(portrait, sphere, 38 * Math.PI / 180, .5, 1.1);
    writePerspectiveSphereFit(landscape, sphere, 38 * Math.PI / 180, 2, 1.1);
    assert.ok(portrait[3]! > landscape[3]!);
    assert.ok(portrait[4]! >= .001 && portrait[5]! > portrait[4]!);
    const base = new Float64Array([.4, .1, 4, 1, 2, 3]), zero = new Float64Array(6), loop = new Float64Array(6), reduced = new Float64Array(6);
    sampleOrbitShowcaseTrack(zero, base, 0, false);
    sampleOrbitShowcaseTrack(loop, base, 24, false);
    sampleOrbitShowcaseTrack(reduced, base, 9, true);
    assert.ok(zero.every((value, index) => Math.abs(value - loop[index]!) < 1e-12));
    assert.deepEqual(reduced, base);
});
