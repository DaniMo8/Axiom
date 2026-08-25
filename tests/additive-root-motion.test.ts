import assert from "node:assert/strict";
import test from "node:test";
import { applyAdditiveAnimation, createAdditiveAnimationWorkspace } from "../src/animation/additive.ts";
import { createAnimationPlayer, sampleAnimationPlayer } from "../src/animation/player.ts";
import { createRootMotionState, extractRootMotion } from "../src/animation/root-motion.ts";
import type { LoadedGltfScene, SceneAnimation } from "../src/assets/glb-scene.ts";
import { createSceneGraph } from "../src/scene/scene-graph.ts";
import { configureSceneAdditiveLayer, configureSceneRootMotion, consumeSceneRootMotion, type SceneEngine } from "../src/app/scene-engine.ts";
const identity = (): Float32Array => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const translationClip
= (name: string, start: number, end: number): SceneAnimation => ({ name, duration: 1, samplers: [{ times: new Float32Array([0, 1]), values:
new Float32Array([start, 0, 0, end, 0, 0]), components: 3, interpolation: "LINEAR" }], channels: [{ sampler: 0, node: 0, path: "translation" }] });
function scene(animations: readonly SceneAnimation[]): LoadedGltfScene {
    return {
        meshes: [], nodes: [{ parent: -1, mesh: -1, skin: -1, localMatrix: identity(), translation: new Float32Array(3), rotation: new Float32Array([0,
                    0, 0, 1]), scale:
                    new Float32Array([1, 1, 1]) }], roots: new Uint32Array([0]), materials: [], images: [], primitiveCount: 0, skins: [], animations
    };
}
test("ANI-016 and ANI-017 apply reference-relative translation, scale, rotation, and masks", () => {
    const base = translationClip("base", 2, 2), additive: SceneAnimation = { name: "additive", duration: 1, samplers: [
            { times: new Float32Array([0, 1]), values: new Float32Array([0, 0, 0, 4, 0, 0]), components: 3, interpolation: "LINEAR" },
            { times: new Float32Array([0, 1]), values: new Float32Array([0, 0, 0, 1, 0, 0, 1, 0]), components: 4, interpolation: "LINEAR" },
            { times: new Float32Array([0, 1]), values: new Float32Array([1, 1, 1, -1, 0, 2]), components: 3, interpolation: "LINEAR" }
        ], channels: [{ sampler: 0, node: 0, path: "translation" }, { sampler: 1, node: 0, path: "rotation" }, { sampler: 2, node: 0, path: "scale" }] };
    const asset = scene([base, additive]), graph
    = createSceneGraph(asset), player = createAnimationPlayer(asset, graph, 0), workspace = createAdditiveAnimationWorkspace(asset, graph, 1, -1, 0);
    sampleAnimationPlayer(player, .5);
    applyAdditiveAnimation(workspace, player, .5, .5, new Float32Array([.5]));
    assert.ok(Math.abs(player.translations[0]! - 2.5) < 1e-6);
    assert.ok(Math.abs(player.scales[0]! - .75) < 1e-6);
    assert.ok(Math.abs(player.scales[1]! - .875) < 1e-6);
    assert.ok(Math.abs(Math.hypot(...player.rotations) - 1) < 1e-6);
    assert.ok(player.rotations[2]! > 0 && player.rotations[3]! > 0);
    sampleAnimationPlayer(player, .5);
    applyAdditiveAnimation(workspace, player, .5, 0);
    assert.equal(player.translations[0], 2);
    assert.equal(player.rotations[3], 1);
});
test("ANI-016 uses an explicit sampled reference and ANI-017 validates atomically", () => {
    const asset = scene([translationClip("base", 0, 0), translationClip("reference", 2, 2), translationClip("additive", 6, 6)]), graph
    = createSceneGraph(asset), player = createAnimationPlayer(asset, graph, 0), workspace = createAdditiveAnimationWorkspace(asset, graph, 2, 1, .5);
    sampleAnimationPlayer(player, 0);
    applyAdditiveAnimation(workspace, player, 0, .5);
    assert.equal(player.translations[0], 2);
    sampleAnimationPlayer(player, 0);
    const before = player.translations.slice();
    assert.throws(() => applyAdditiveAnimation(workspace, player, 0, .5, new Float32Array([2])), RangeError);
    assert.deepEqual(player.translations, before);
    assert.throws(() => createAdditiveAnimationWorkspace(asset, { ...graph, nodeCount: 2 }, 2, -1, 0), RangeError);
});
test("ANI-017 performs 10,000 steady-state samples without typed-array construction", () => {
    const asset = scene([translationClip("base", 0, 0), translationClip("add", 0, 1)]), graph = createSceneGraph(asset), player
    = createAnimationPlayer(asset, graph, 0), workspace = createAdditiveAnimationWorkspace(asset, graph, 1, -1, 0), Original = globalThis.Float32Array;
    let allocations = 0;
    Object.defineProperty(globalThis, "Float32Array",
    { value: new Proxy(Original, { construct(target, args) { allocations += 1; return Reflect.construct(target, args); } }), configurable: true });
    try {
        for (let index = 0; index < 10000; index += 1) {
            sampleAnimationPlayer(player, .5);
            applyAdditiveAnimation(workspace, player, .5, 1);
        }
    }
    finally {
        Object.defineProperty(globalThis, "Float32Array", { value: Original, configurable: true });
    }
    assert.equal(allocations, 0);
});
test("ANI-018 and ANI-019 unwrap loops, span gaps, reset seeks, and remove selected axes", () => {
    const asset = scene([translationClip("walk", 0, 10)]), graph
    = createSceneGraph(asset), player = createAnimationPlayer(asset, graph, 0), state = createRootMotionState(player, 0, new Uint8Array([1, 0, 0]));
    sampleAnimationPlayer(player, .9);
    assert.deepEqual(Array.from(extractRootMotion(state, player, .9, true)), [0, 0, 0]);
    assert.equal(player.translations[0], 0);
    sampleAnimationPlayer(player, 1.1);
    assert.ok(Math.abs(extractRootMotion(state, player, 1.1, true)[0]! - 2) < 1e-5);
    assert.equal(player.translations[0], 0);
    sampleAnimationPlayer(player, 3.1);
    assert.ok(Math.abs(extractRootMotion(state, player, 3.1, false)[0]! - 20) < 1e-5);
    sampleAnimationPlayer(player, .2);
    assert.deepEqual(Array.from(extractRootMotion(state, player, .2, false)), [0, 0, 0]);
    assert.throws(() => createRootMotionState(player, 0, new Uint8Array([0, 0, 0])), RangeError);
    assert.throws(() => extractRootMotion(state, createAnimationPlayer(asset, createSceneGraph(asset), 0), 1, false), RangeError);
});
test("ANI-020 through ANI-022 publish replacement configuration and consume deltas exactly once", () => {
    const asset = scene([translationClip("walk", 0, 10), translationClip("lean",
    0, 2)]), graph = createSceneGraph(asset), player = createAnimationPlayer(asset, graph, 0), accumulated = new Float32Array([1, 2, 3]);
    const engine = { asset, graph, animationPlayer: player, additiveWorkspace: null, additiveMask: null, additiveWeight:
    0, additiveTime: 9, rootMotionState: null, rootMotionInPlace: false, rootMotionAccumulated: accumulated } as unknown as SceneEngine;
    const mask = new Float32Array([.5]);
    configureSceneAdditiveLayer(engine, 1, -1, 0, .75, mask);
    mask[0] = 0;
    assert.equal(engine.additiveMask?.[0], .5);
    assert.equal(engine.additiveWeight, .75);
    assert.equal(engine.additiveTime, 0);
    const retained = engine.additiveWorkspace;
    assert.throws(() => configureSceneAdditiveLayer(engine, 1, -1, 0, 2), RangeError);
    assert.equal(engine.additiveWorkspace, retained);
    configureSceneAdditiveLayer(engine, null, -1, 0, 0);
    assert.equal(engine.additiveWorkspace, null);
    configureSceneRootMotion(engine, 0, new Uint8Array([1, 0, 0]), true);
    assert.equal(engine.rootMotionInPlace, true);
    assert.deepEqual(Array.from(accumulated), [0, 0, 0]);
    accumulated.set([4, 5, 6]);
    const out = new Float32Array(3);
    assert.equal(consumeSceneRootMotion(engine, out), out);
    assert.deepEqual(Array.from(out), [4, 5, 6]);
    assert.deepEqual(Array.from(accumulated), [0, 0, 0]);
    assert.throws(() => consumeSceneRootMotion(engine, accumulated), RangeError);
    configureSceneRootMotion(engine, null, new Uint8Array([1, 0, 0]), false);
    assert.equal(engine.rootMotionState, null);
});
