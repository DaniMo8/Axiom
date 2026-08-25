import assert from "node:assert/strict";
import test from "node:test";
import { assessBlenderSceneReadiness, compileCharacterAnimationRoleMap } from "../src/integration/blender-pool-workbench.ts";
const id = (digit: string) => digit.repeat(32);
const digest = (digit: string) => digit.repeat(64);
test("AX-BLD-008 maps exporter clip names atomically and detects incompatible character rigs", () => {
    const roles = Object.freeze(["idle", "walk", "dive", "swim", "get-out"] as const);
    const aliases = Object.freeze({ "get-out": Object.freeze(["GetOut", "ClimbOut"]) });
    const compatible = compileCharacterAnimationRoleMap(Object.freeze([
        Object.freeze({ assetId: id("1"), skeletonSignature: digest("a"),
            clipNames: Object.freeze(["Rig_Idle.001", "Walk", "Dive_Start", "Swim_Loop", "ClimbOut_End"]) }),
        Object.freeze({ assetId: id("2"), skeletonSignature: digest("a"),
            clipNames: Object.freeze(["Idle", "WalkForward", "Dive", "Swim", "GetOut"]) }),
    ]), roles, aliases);
    assert.equal(compatible.compatible, true);
    assert.equal(compatible.complete, true);
    assert.equal(compatible.maps[0]!.bindings.length, 5);
    assert.equal(Object.isFrozen(compatible.maps), true);
    const incompatible = compileCharacterAnimationRoleMap(Object.freeze([
        Object.freeze({ assetId: id("1"), skeletonSignature: digest("a"), clipNames: Object.freeze(["Idle"]) }),
        Object.freeze({ assetId: id("2"), skeletonSignature: digest("b"), clipNames: Object.freeze(["Idle"]) }),
    ]), Object.freeze(["idle"]), Object.freeze({}));
    assert.equal(incompatible.compatible, false);
    assert.deepEqual(incompatible.findings, ["selection:skeleton-signature:incompatible"]);
});
test("AX-BLD-008 reports missing and ambiguous roles without publishing a partial success", () => {
    const receipt = compileCharacterAnimationRoleMap(Object.freeze([Object.freeze({ assetId: id("1"),
            skeletonSignature: digest("a"), clipNames: Object.freeze(["Idle_A", "Idle_B"]) })]), Object.freeze(["idle", "walk"]), Object.freeze({}));
    assert.equal(receipt.complete, false);
    assert.deepEqual(receipt.findings, [`${id("1")}:idle:ambiguous`, `${id("1")}:walk:missing`]);
    assert.throws(() => compileCharacterAnimationRoleMap([] as never, Object.freeze(["idle"]), Object.freeze({})), RangeError);
});
test("AX-BLD-009 accepts a production scene and explains late-runtime failure causes", () => {
    const ready = assessBlenderSceneReadiness("complete-scene", Object.freeze({ schema: "axiom.blender-scene/1" as const,
        unitScaleMeters: 1, sourceUpAxis: "Z" as const, gltfUpAxis: "Y" as const,
        stableEntityIds: Object.freeze([id("1"), id("2")]), meshCount: 2, materialCount: 2, cameraCount: 1,
        lightCount: 1, skinCount: 1, animationCount: 5, decodedImagePixels: 1024 * 1024,
        invalidParticleDefinitions: 0, bounds: Object.freeze([-5, -2, 0, 5, 2, 10] as const) }));
    assert.equal(ready.publishable, true);
    assert.deepEqual(ready.findings, []);
    const failed = assessBlenderSceneReadiness("complete-scene", Object.freeze({ schema: "axiom.blender-scene/1" as const,
        unitScaleMeters: .01, sourceUpAxis: "Y" as const, gltfUpAxis: "Y" as const,
        stableEntityIds: Object.freeze([id("1")]), meshCount: 2, materialCount: 0, cameraCount: 0,
        lightCount: 0, skinCount: 0, animationCount: 0, decodedImagePixels: 67108865,
        invalidParticleDefinitions: 1, bounds: Object.freeze([0, 0, 0, 0, 0, 0] as const) }));
    assert.equal(failed.publishable, false);
    assert.deepEqual(failed.findings.map(value => value.code), ["axes.unsupported", "character.clips-missing",
        "character.skin-missing", "identity.incomplete", "images.decoded-limit", "particles.invalid",
        "scene.bounds-degenerate", "scene.camera-missing", "scene.light-missing", "units.non-meter"]);
    assert.equal(failed.findings.every(value => value.remedy.length > 0), true);
});
